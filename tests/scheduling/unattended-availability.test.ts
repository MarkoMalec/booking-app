import assert from "node:assert/strict";
import test from "node:test";
import { fromZonedTime } from "date-fns-tz";
import {
  generatePublicSlots,
  generateSlots,
} from "../../src/lib/scheduling/slotGenerator.js";

const BUSINESS_ID = "business-a";
const LOCATION_ID = "location-a";
/** The service being inserted into somebody else's free window. */
const BLOW_DRY = 1;
/** Colouring: 20 minutes of work, 40 free, 30 minutes of work. */
const COLOURING = 2;
const WORKER_ID = 3;
const DATE = "2026-08-25";
const TIMEZONE = "Europe/Zagreb";

const local = (time: string) => fromZonedTime(`${DATE}T${time}`, TIMEZONE);

type Appointment = {
  startTime: Date;
  endTime: Date;
  serviceId: number;
  unattendedStartsAt?: Date | null;
  unattendedEndsAt?: Date | null;
};

/**
 * One worker who can do both services, a colouring booked 14:00-15:30, and a
 * 30-minute blow dry looking for somewhere to go.
 */
function schedulingDatabase(input: {
  slotIntervalMinutes: number;
  appointments: Appointment[];
  colouringWindow?: { offset: number | null; duration: number | null };
  blowDryMinutes?: number;
  breaks?: Array<{ startsAt: string; endsAt: string }>;
  mode?: "ALL" | "REDUCE_GAPS" | "ELIMINATE_GAPS";
}) {
  const window = input.colouringWindow ?? { offset: 20, duration: 40 };
  const catalog = {
    [BLOW_DRY]: {
      duration: input.blowDryMinutes ?? 30,
      unattendedOffsetMinutes: null as number | null,
      unattendedDurationMinutes: null as number | null,
    },
    [COLOURING]: {
      duration: 90,
      unattendedOffsetMinutes: window.offset,
      unattendedDurationMinutes: window.duration,
    },
  };

  return {
    location: {
      findFirst: async () => ({
        id: LOCATION_ID,
        timezone: TIMEZONE,
        settings: {
          bookingHorizonDays: 14,
          minimumLeadMinutes: 0,
          slotIntervalMinutes: input.slotIntervalMinutes,
          onlineBookingSlotMode: input.mode ?? "ALL",
          multiServiceBookingMode: "SINGLE_SERVICE",
          maxInterServiceWaitMinutes: 0,
        },
        openingHours: [
          { dayOfWeek: 2, opensAt: "09:00", closesAt: "18:00", isClosed: false },
        ],
      }),
    },
    workerService: {
      findMany: async (args: {
        where: { workerId?: number; serviceId?: { in?: number[] } };
      }) => {
        if (args.where.serviceId?.in) {
          return args.where.serviceId.in.map((serviceId) => ({
            serviceId,
            workerId: WORKER_ID,
          }));
        }
        return Object.entries(catalog).map(([serviceId, service]) => ({
          serviceId: Number(serviceId),
          customDuration: null,
          customPrice: null,
          locationSettings: [],
          service: {
            ...service,
            price: 10,
            locations: [
              {
                enabled: true,
                durationOverride: null,
                priceOverride: null,
                slotIntervalMinutes: null,
              },
            ],
          },
        }));
      },
    },
    workerLocationAssignment: {
      findFirst: async () => ({
        id: "assignment-a",
        startsAt: local("00:00"),
        endsAt: null,
      }),
    },
    workerTransfer: { findFirst: async () => null },
    workerShift: {
      findMany: async () => [{ startsAt: "09:00", endsAt: "18:00" }],
    },
    workerBreak: { findMany: async () => input.breaks ?? [] },
    workerScheduleException: { findMany: async () => [] },
    locationClosure: { findMany: async () => [] },
    appointment: { findMany: async () => input.appointments },
    waitlistOffer: { findMany: async () => [] },
  };
}

const colouringAt = (overrides: Partial<Appointment> = {}): Appointment => ({
  startTime: local("14:00"),
  endTime: local("15:30"),
  serviceId: COLOURING,
  unattendedStartsAt: local("14:20"),
  unattendedEndsAt: local("15:00"),
  ...overrides,
});

const startsFor = async (
  database: ReturnType<typeof schedulingDatabase>,
  serviceId = BLOW_DRY,
) =>
  new Set(
    (
      await generateSlots({
        businessId: BUSINESS_ID,
        locationId: LOCATION_ID,
        workerId: WORKER_ID,
        serviceId,
        date: DATE,
        ignoreBookingWindow: true,
        database: database as never,
      })
    ).map((slot) => new Date(slot.startTime).getTime()),
  );

void test("a 30-minute visit fits the free window once separation is applied", async () => {
  const starts = await startsFor(
    schedulingDatabase({
      slotIntervalMinutes: 5,
      appointments: [colouringAt()],
    }),
  );

  assert.equal(starts.has(local("14:25").getTime()), true);
  // The worker is still applying colour before 14:20 and back at 15:00, both
  // guarded by the location's five-minute separation.
  assert.equal(starts.has(local("14:20").getTime()), false);
  assert.equal(starts.has(local("14:30").getTime()), false);
});

void test("the separation eats a window that is too short to sell", async () => {
  const starts = await startsFor(
    schedulingDatabase({
      slotIntervalMinutes: 15,
      appointments: [colouringAt()],
    }),
  );

  for (const time of ["14:20", "14:25", "14:35", "14:45", "15:00"]) {
    assert.equal(starts.has(local(time).getTime()), false);
  }
  assert.equal(starts.has(local("15:45").getTime()), true);
});

void test("an appointment without a window still blocks in full", async () => {
  const starts = await startsFor(
    schedulingDatabase({
      slotIntervalMinutes: 5,
      appointments: [
        colouringAt({ unattendedStartsAt: null, unattendedEndsAt: null }),
      ],
    }),
  );

  assert.equal(starts.has(local("14:25").getTime()), false);
  assert.equal(starts.has(local("15:35").getTime()), true);
});

void test("a break inside the window removes it without any special case", async () => {
  const starts = await startsFor(
    schedulingDatabase({
      slotIntervalMinutes: 5,
      appointments: [colouringAt()],
      breaks: [{ startsAt: "14:30", endsAt: "14:45" }],
    }),
  );

  assert.equal(starts.has(local("14:25").getTime()), false);
});

void test("booking the colouring itself resolves its window to instants", async () => {
  const slots = await generatePublicSlots({
    businessId: BUSINESS_ID,
    locationId: LOCATION_ID,
    workerId: WORKER_ID,
    serviceIds: [COLOURING],
    date: DATE,
    ignoreBookingWindow: true,
    database: schedulingDatabase({
      slotIntervalMinutes: 15,
      appointments: [],
    }) as never,
  });
  const nineOClock = slots.find(
    (slot) => new Date(slot.startTime).getTime() === local("09:00").getTime(),
  );

  assert.ok(nineOClock);
  assert.equal(
    nineOClock.segments[0]?.unattendedStartsAt,
    local("09:20").toISOString(),
  );
  assert.equal(
    nineOClock.segments[0]?.unattendedEndsAt,
    local("10:00").toISOString(),
  );
});

void test("a service without a window resolves to no instants", async () => {
  const slots = await generatePublicSlots({
    businessId: BUSINESS_ID,
    locationId: LOCATION_ID,
    workerId: WORKER_ID,
    serviceIds: [BLOW_DRY],
    date: DATE,
    ignoreBookingWindow: true,
    database: schedulingDatabase({
      slotIntervalMinutes: 15,
      appointments: [],
    }) as never,
  });

  assert.equal(slots[0]?.segments[0]?.unattendedStartsAt, null);
  assert.equal(slots[0]?.segments[0]?.unattendedEndsAt, null);
});

void test("a window the worker could not return from is never resolved", async () => {
  const slots = await generatePublicSlots({
    businessId: BUSINESS_ID,
    locationId: LOCATION_ID,
    workerId: WORKER_ID,
    serviceIds: [COLOURING],
    date: DATE,
    ignoreBookingWindow: true,
    database: schedulingDatabase({
      slotIntervalMinutes: 15,
      appointments: [],
      // 20 + 70 leaves nothing after it inside a 90-minute visit.
      colouringWindow: { offset: 20, duration: 70 },
    }) as never,
  });

  assert.equal(slots[0]?.segments[0]?.unattendedStartsAt, null);
});

void test("the freed window is exposed even in the strictest online mode", async () => {
  const slots = await generatePublicSlots({
    businessId: BUSINESS_ID,
    locationId: LOCATION_ID,
    workerId: WORKER_ID,
    serviceIds: [BLOW_DRY],
    date: DATE,
    ignoreBookingWindow: true,
    database: schedulingDatabase({
      slotIntervalMinutes: 5,
      appointments: [colouringAt()],
      mode: "ELIMINATE_GAPS",
    }) as never,
  });

  assert.equal(
    slots.some(
      (slot) => new Date(slot.startTime).getTime() === local("14:25").getTime(),
    ),
    true,
  );
});
