import assert from "node:assert/strict";
import test from "node:test";
import { fromZonedTime } from "date-fns-tz";
import { generatePublicSlots } from "../../src/lib/scheduling/slotGenerator.js";
import type { OnlineBookingSlotMode } from "../../src/lib/scheduling/slotRanking.js";

const BUSINESS_ID = "business-a";
const LOCATION_ID = "location-a";
const SERVICE_ID = 3;
const DATE = "2026-08-25";
const TIMEZONE = "Europe/Zagreb";

const local = (time: string) => fromZonedTime(`${DATE}T${time}`, TIMEZONE);

function schedulingDatabase(input: {
  mode: OnlineBookingSlotMode;
  workerDurations: Record<number, number>;
  withLunchBreak?: boolean;
}) {
  const appointments = [
    { startTime: local("09:05"), endTime: local("10:20") },
    { startTime: local("12:30"), endTime: local("14:40") },
  ];

  return {
    location: {
      findFirst: async () => ({
        id: LOCATION_ID,
        timezone: TIMEZONE,
        settings: {
          bookingHorizonDays: 14,
          minimumLeadMinutes: 0,
          slotIntervalMinutes: 5,
          onlineBookingSlotMode: input.mode,
          multiServiceBookingMode: "ALLOW_DIFFERENT_WORKERS",
          maxInterServiceWaitMinutes: 0,
        },
        openingHours: [
          {
            dayOfWeek: 2,
            opensAt: "09:00",
            closesAt: "17:00",
            isClosed: false,
          },
        ],
      }),
    },
    workerService: {
      findMany: async (args: {
        where: { workerId?: number; serviceId?: { in?: number[] } };
        select?: { workerId?: boolean };
      }) => {
        if (args.where.serviceId?.in) {
          const workerIds = args.where.workerId
            ? [String(args.where.workerId)]
            : Object.keys(input.workerDurations);
          return workerIds.map((workerId) => ({
            workerId: Number(workerId),
            serviceId: SERVICE_ID,
          }));
        }
        return [
          {
            serviceId: SERVICE_ID,
            customDuration: input.workerDurations[args.where.workerId!],
            customPrice: null,
            service: {
              duration: 10,
              price: 10,
              locations: [{ durationOverride: null, priceOverride: null }],
            },
          },
        ];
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
      findMany: async () => [{ startsAt: "09:00", endsAt: "17:00" }],
    },
    workerBreak: {
      findMany: async () =>
        input.withLunchBreak ? [{ startsAt: "12:00", endsAt: "12:30" }] : [],
    },
    workerScheduleException: { findMany: async () => [] },
    locationClosure: { findMany: async () => [] },
    appointment: { findMany: async () => appointments },
  };
}

void test("a 130-minute exact fit is recommended and wins any-worker assignment", async () => {
  const slots = await generatePublicSlots({
    businessId: BUSINESS_ID,
    locationId: LOCATION_ID,
    serviceIds: [SERVICE_ID],
    date: DATE,
    ignoreBookingWindow: true,
    database: schedulingDatabase({
      mode: "REDUCE_GAPS",
      workerDurations: { 2: 130, 3: 60 },
    }) as never,
  });
  const exactFit = slots.find(
    (slot) => new Date(slot.startTime).getTime() === local("10:20").getTime(),
  );

  assert.ok(exactFit);
  assert.equal(exactFit.workerId, 2);
  assert.equal(new Date(exactFit.endTime).getTime(), local("12:30").getTime());
  assert.equal(exactFit.recommended, true);
});

void test("a fixed worker break remains a hard constraint", async () => {
  const slots = await generatePublicSlots({
    businessId: BUSINESS_ID,
    locationId: LOCATION_ID,
    workerId: 2,
    serviceIds: [SERVICE_ID],
    date: DATE,
    ignoreBookingWindow: true,
    database: schedulingDatabase({
      mode: "REDUCE_GAPS",
      workerDurations: { 2: 130 },
      withLunchBreak: true,
    }) as never,
  });

  assert.equal(
    slots.some(
      (slot) => new Date(slot.startTime).getTime() === local("10:20").getTime(),
    ),
    false,
  );
});

void test("adjacent mode exposes only slots next to existing blockers once anchored", async () => {
  const slots = await generatePublicSlots({
    businessId: BUSINESS_ID,
    locationId: LOCATION_ID,
    workerId: 3,
    serviceIds: [SERVICE_ID],
    date: DATE,
    ignoreBookingWindow: true,
    database: schedulingDatabase({
      mode: "ELIMINATE_GAPS",
      workerDurations: { 3: 60 },
    }) as never,
  });
  const starts = new Set(
    slots.map((slot) => new Date(slot.startTime).getTime()),
  );

  assert.equal(starts.has(local("14:40").getTime()), true);
  assert.equal(starts.has(local("16:00").getTime()), false);
  assert.equal(starts.has(local("15:00").getTime()), false);
});
