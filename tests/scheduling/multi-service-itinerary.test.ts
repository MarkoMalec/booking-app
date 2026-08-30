import assert from "node:assert/strict";
import test from "node:test";
import { fromZonedTime } from "date-fns-tz";
import { generatePublicSlots } from "../../src/lib/scheduling/slotGenerator.js";

const DATE = "2026-08-25";
const TIMEZONE = "Europe/Zagreb";
const local = (time: string) => fromZonedTime(`${DATE}T${time}`, TIMEZONE);

type Mode =
  | "SINGLE_SERVICE"
  | "SAME_WORKER"
  | "PREFER_SAME_WORKER"
  | "ALLOW_DIFFERENT_WORKERS";

function database(input: {
  mode: Mode;
  maxWait: 0 | 5 | 10 | 15;
  qualifications: Record<number, number[]>;
  appointments?: Record<number, Array<{ startTime: Date; endTime: Date }>>;
}) {
  const service = (serviceId: number, workerId: number) => ({
    serviceId,
    customDuration: 30,
    customPrice: serviceId * 10 + workerId,
    service: {
      duration: 30,
      price: serviceId * 10,
      locations: [{ durationOverride: null, priceOverride: null }],
    },
  });
  return {
    location: {
      findFirst: async () => ({
        timezone: TIMEZONE,
        settings: {
          bookingHorizonDays: 30,
          minimumLeadMinutes: 0,
          slotIntervalMinutes: 5,
          onlineBookingSlotMode: "ALL",
          multiServiceBookingMode: input.mode,
          maxInterServiceWaitMinutes: input.maxWait,
        },
        openingHours: [
          {
            dayOfWeek: 2,
            opensAt: "09:00",
            closesAt: "12:00",
            isClosed: false,
          },
        ],
      }),
    },
    workerService: {
      findMany: async (args: {
        where: { workerId?: number; serviceId?: { in: number[] } };
      }) => {
        if (args.where.serviceId?.in) {
          return args.where.serviceId.in.flatMap((serviceId) =>
            (input.qualifications[serviceId] ?? [])
              .filter(
                (workerId) =>
                  args.where.workerId === undefined ||
                  args.where.workerId === workerId,
              )
              .map((workerId) => ({ serviceId, workerId })),
          );
        }
        const workerId = args.where.workerId!;
        return Object.entries(input.qualifications).flatMap(
          ([serviceId, workerIds]) =>
            workerIds.includes(workerId)
              ? [service(Number(serviceId), workerId)]
              : [],
        );
      },
    },
    workerLocationAssignment: {
      findFirst: async () => ({
        id: "assignment",
        startsAt: local("00:00"),
        endsAt: null,
      }),
    },
    workerTransfer: { findFirst: async () => null },
    workerShift: {
      findMany: async () => [{ startsAt: "09:00", endsAt: "12:00" }],
    },
    workerBreak: { findMany: async () => [] },
    workerScheduleException: { findMany: async () => [] },
    locationClosure: { findMany: async () => [] },
    appointment: {
      findMany: async (args: { where: { workerId: number } }) =>
        input.appointments?.[args.where.workerId] ?? [],
    },
    waitlistOffer: { findMany: async () => [] },
  };
}

const options = {
  businessId: "business-a",
  locationId: "location-a",
  serviceIds: [1, 2],
  date: DATE,
  ignoreBookingWindow: true,
};

void test("same-worker mode rejects a basket split across qualifications", async () => {
  const slots = await generatePublicSlots({
    ...options,
    database: database({
      mode: "SAME_WORKER",
      maxWait: 0,
      qualifications: { 1: [1], 2: [2] },
    }) as never,
  });
  assert.equal(slots.length, 0);
});

void test("multi-worker mode builds a complete ordered back-to-back itinerary", async () => {
  const slots = await generatePublicSlots({
    ...options,
    database: database({
      mode: "ALLOW_DIFFERENT_WORKERS",
      maxWait: 0,
      qualifications: { 1: [1], 2: [2] },
    }) as never,
  });
  const first = slots.find(
    (slot) => new Date(slot.startTime).getTime() === local("09:00").getTime(),
  );
  assert.ok(first);
  assert.deepEqual(
    first.segments.map((segment) => [segment.serviceId, segment.workerId]),
    [
      [1, 1],
      [2, 2],
    ],
  );
  assert.equal(first.segments[1]?.startTime, local("09:30").toISOString());
  assert.equal(first.totalWaitMinutes, 0);
  assert.equal(first.totalPrice, 33);
});

void test("configured wait is enforced against the complete itinerary", async () => {
  const blocked = { startTime: local("09:25"), endTime: local("09:35") };
  const withTenMinutes = await generatePublicSlots({
    ...options,
    database: database({
      mode: "ALLOW_DIFFERENT_WORKERS",
      maxWait: 10,
      qualifications: { 1: [1], 2: [2] },
      appointments: { 2: [blocked] },
    }) as never,
  });
  const allowed = withTenMinutes.find(
    (slot) => new Date(slot.startTime).getTime() === local("09:00").getTime(),
  );
  assert.ok(allowed);
  assert.equal(allowed.totalWaitMinutes, 10);
  assert.equal(allowed.segments[1]?.startTime, local("09:40").toISOString());

  const withFiveMinutes = await generatePublicSlots({
    ...options,
    database: database({
      mode: "ALLOW_DIFFERENT_WORKERS",
      maxWait: 5,
      qualifications: { 1: [1], 2: [2] },
      appointments: { 2: [blocked] },
    }) as never,
  });
  assert.equal(
    withFiveMinutes.some(
      (slot) => new Date(slot.startTime).getTime() === local("09:00").getTime(),
    ),
    false,
  );
});

void test("preference and explicit selection keep one worker when possible", async () => {
  const preferred = await generatePublicSlots({
    ...options,
    database: database({
      mode: "PREFER_SAME_WORKER",
      maxWait: 0,
      qualifications: { 1: [1], 2: [1, 2] },
    }) as never,
  });
  assert.ok(preferred.length > 0);
  assert.deepEqual(
    preferred[0]!.segments.map((segment) => segment.workerId),
    [1, 1],
  );

  const explicit = await generatePublicSlots({
    ...options,
    workerId: 2,
    database: database({
      mode: "ALLOW_DIFFERENT_WORKERS",
      maxWait: 15,
      qualifications: { 1: [1], 2: [2] },
    }) as never,
  });
  assert.equal(explicit.length, 0);
});

void test("a flexible six-service basket remains a bounded complete search", async () => {
  const workerIds = [1, 2, 3, 4, 5, 6];
  const slots = await generatePublicSlots({
    ...options,
    serviceIds: [1, 2, 3, 4, 5, 6],
    maxSlots: 3,
    database: database({
      mode: "ALLOW_DIFFERENT_WORKERS",
      maxWait: 15,
      qualifications: Object.fromEntries(
        [1, 2, 3, 4, 5, 6].map((serviceId) => [serviceId, workerIds]),
      ),
    }) as never,
  });
  assert.equal(slots.length, 1);
  assert.equal(slots[0]?.segments.length, 6);
  assert.equal(
    new Set(slots[0]?.segments.map((segment) => segment.workerId)).size,
    1,
  );
});
