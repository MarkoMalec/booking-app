import assert from "node:assert/strict";
import test from "node:test";
import { fromZonedTime } from "date-fns-tz";
import {
  generateSlots,
  resolveRequestedSlot,
} from "../../src/lib/scheduling/slotGenerator.js";
import {
  effectiveShiftRulesForDate,
  isShiftActiveOnDate,
} from "../../src/lib/scheduling/shiftRecurrence.js";

void test("weekly rules can alternate every second week inside an effective range", () => {
  const rule = {
    dayOfWeek: 1,
    recurrenceKind: "WEEKLY" as const,
    recurrenceInterval: 2,
    recurrenceAnchor: "2026-08-24",
    effectiveFrom: "2026-08-24",
    effectiveTo: "2026-09-30",
  };

  assert.equal(isShiftActiveOnDate(rule, "2026-08-24"), true);
  assert.equal(isShiftActiveOnDate(rule, "2026-08-31"), false);
  assert.equal(isShiftActiveOnDate(rule, "2026-09-07"), true);
  assert.equal(isShiftActiveOnDate(rule, "2026-10-05"), false);
});

void test("daily rules support custom every-N-day patterns", () => {
  const rule = {
    dayOfWeek: 2,
    recurrenceKind: "DAILY" as const,
    recurrenceInterval: 3,
    recurrenceAnchor: "2026-08-25",
    effectiveFrom: "2026-08-25",
    effectiveTo: null,
  };

  assert.equal(isShiftActiveOnDate(rule, "2026-08-25"), true);
  assert.equal(isShiftActiveOnDate(rule, "2026-08-26"), false);
  assert.equal(isShiftActiveOnDate(rule, "2026-08-28"), true);
});

void test("a newer planner assignment replaces the default shift for that date", () => {
  const rules = [
    {
      id: 1,
      dayOfWeek: 1,
      startsAt: "07:00",
      endsAt: "15:00",
      recurrenceKind: "WEEKLY" as const,
      recurrenceInterval: 1,
      isPlannerOverride: false,
      createdAt: "2026-08-01T08:00:00.000Z",
    },
    {
      id: 2,
      dayOfWeek: 1,
      startsAt: "15:00",
      endsAt: "23:00",
      effectiveFrom: "2026-08-24",
      effectiveTo: "2026-08-24",
      recurrenceKind: "WEEKLY" as const,
      recurrenceInterval: 1,
      isPlannerOverride: true,
      createdAt: "2026-08-20T08:00:00.000Z",
    },
  ];

  assert.deepEqual(
    effectiveShiftRulesForDate(rules, "2026-08-24").map((rule) => rule.id),
    [2],
  );
  assert.deepEqual(
    effectiveShiftRulesForDate(rules, "2026-08-31").map((rule) => rule.id),
    [1],
  );
});

void test("the newest overlapping planner assignment wins", () => {
  const rules = [
    {
      id: 2,
      dayOfWeek: 1,
      recurrenceKind: "WEEKLY" as const,
      recurrenceInterval: 1,
      isPlannerOverride: true,
      createdAt: "2026-08-20T08:00:00.000Z",
    },
    {
      id: 3,
      dayOfWeek: 1,
      recurrenceKind: "WEEKLY" as const,
      recurrenceInterval: 1,
      isPlannerOverride: true,
      createdAt: "2026-08-21T08:00:00.000Z",
    },
  ];

  assert.deepEqual(
    effectiveShiftRulesForDate(rules, "2026-08-24").map((rule) => rule.id),
    [3],
  );
});

function database() {
  return {
    location: {
      findFirst: async () => ({
        timezone: "Europe/Zagreb",
        settings: {
          bookingHorizonDays: 365,
          minimumLeadMinutes: 0,
          slotIntervalMinutes: 60,
          onlineBookingSlotMode: "ALL",
        },
        openingHours: [
          {
            dayOfWeek: 1,
            opensAt: "09:00",
            closesAt: "10:00",
            isClosed: false,
          },
        ],
      }),
    },
    workerService: {
      findFirst: async () => ({ id: 1 }),
      findMany: async () => [
        {
          serviceId: 3,
          customDuration: 60,
          customPrice: null,
          service: {
            duration: 60,
            price: 30,
            locations: [{ durationOverride: null, priceOverride: null }],
          },
        },
      ],
    },
    workerLocationAssignment: {
      findFirst: async () => ({
        id: "assignment",
        startsAt: new Date("2026-01-01T00:00:00.000Z"),
        endsAt: null,
      }),
    },
    workerTransfer: { findFirst: async () => null },
    workerShift: {
      findMany: async () => [
        {
          startsAt: "09:00",
          endsAt: "10:00",
          dayOfWeek: 1,
          recurrenceKind: "WEEKLY",
          recurrenceInterval: 2,
          recurrenceAnchor: new Date("2026-08-24T00:00:00.000Z"),
          effectiveFrom: new Date("2026-08-24T00:00:00.000Z"),
          effectiveTo: null,
        },
      ],
    },
    workerBreak: { findMany: async () => [] },
    workerScheduleException: { findMany: async () => [] },
    locationClosure: { findMany: async () => [] },
    waitlistOffer: { findMany: async () => [] },
    appointment: { findMany: async () => [] },
  };
}

void test("the authoritative slot engine excludes an off-week", async () => {
  const slots = await generateSlots({
    businessId: "business-a",
    locationId: "location-a",
    workerId: 2,
    serviceId: 3,
    date: "2026-08-31",
    ignoreBookingWindow: true,
    database: database() as never,
  });

  assert.deepEqual(slots, []);
});

void test("the authoritative slot engine validates an admin-resized duration", async () => {
  const startTime = fromZonedTime("2026-08-24T09:00:00", "Europe/Zagreb");
  const endTime = fromZonedTime("2026-08-24T09:30:00", "Europe/Zagreb");
  const resolved = await resolveRequestedSlot({
    businessId: "business-a",
    locationId: "location-a",
    workerId: 2,
    serviceId: 3,
    startTime,
    endTime,
    ignoreBookingWindow: true,
    database: database() as never,
  });

  assert.equal(resolved.startTime, startTime.toISOString());
  assert.equal(resolved.endTime, endTime.toISOString());
  assert.equal(resolved.duration, 30);
});

void test("an authorized manual override ignores only appointment collisions", async () => {
  const startTime = fromZonedTime("2026-08-24T09:00:00", "Europe/Zagreb");
  const endTime = fromZonedTime("2026-08-24T09:30:00", "Europe/Zagreb");
  const base = database();
  const occupiedDatabase = {
    ...base,
    appointment: {
      findMany: async () => [{ startTime, endTime }],
    },
  };

  await assert.rejects(
    resolveRequestedSlot({
      businessId: "business-a",
      locationId: "location-a",
      workerId: 2,
      serviceId: 3,
      startTime,
      endTime,
      ignoreBookingWindow: true,
      database: occupiedDatabase as never,
    }),
    /selected time is no longer available/i,
  );

  const resolved = await resolveRequestedSlot({
    businessId: "business-a",
    locationId: "location-a",
    workerId: 2,
    serviceId: 3,
    startTime,
    endTime,
    ignoreBookingWindow: true,
    allowAppointmentOverlap: true,
    database: occupiedDatabase as never,
  });

  assert.equal(resolved.startTime, startTime.toISOString());
  assert.equal(resolved.endTime, endTime.toISOString());
});

void test("the slot engine uses a planner override instead of the default shift", async () => {
  const base = database();
  const overrideDatabase = {
    ...base,
    location: {
      findFirst: async () => ({
        timezone: "Europe/Zagreb",
        settings: {
          bookingHorizonDays: 365,
          minimumLeadMinutes: 0,
          slotIntervalMinutes: 60,
          onlineBookingSlotMode: "ALL",
        },
        openingHours: [
          {
            dayOfWeek: 1,
            opensAt: "09:00",
            closesAt: "11:00",
            isClosed: false,
          },
        ],
      }),
    },
    workerShift: {
      findMany: async () => [
        {
          id: 1,
          startsAt: "09:00",
          endsAt: "10:00",
          dayOfWeek: 1,
          isPlannerOverride: false,
          breakMode: "INHERIT",
          createdAt: new Date("2026-08-01T08:00:00.000Z"),
        },
        {
          id: 2,
          startsAt: "10:00",
          endsAt: "11:00",
          dayOfWeek: 1,
          effectiveFrom: new Date("2026-08-24T00:00:00.000Z"),
          effectiveTo: new Date("2026-08-24T00:00:00.000Z"),
          isPlannerOverride: true,
          breakMode: "NONE",
          createdAt: new Date("2026-08-20T08:00:00.000Z"),
        },
      ],
    },
  };
  const slots = await generateSlots({
    businessId: "business-a",
    locationId: "location-a",
    workerId: 2,
    serviceId: 3,
    date: "2026-08-24",
    ignoreBookingWindow: true,
    database: overrideDatabase as never,
  });

  assert.deepEqual(
    slots.map((slot) => new Date(slot.startTime).getTime()),
    [fromZonedTime("2026-08-24T10:00", "Europe/Zagreb").getTime()],
  );
});
