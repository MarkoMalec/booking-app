import assert from "node:assert/strict";
import test from "node:test";
import {
  parseOfferSegments,
  publicWaitlistRequestSchema,
  staffWaitlistEntrySchema,
  weekdayOfDate,
  windowCoversDate,
  windowCoversTime,
  windowDates,
} from "../../src/lib/waitlist/contracts.ts";

const baseWindow = {
  earliestDate: "2026-09-01",
  latestDate: "2026-09-10",
  daysOfWeek: [] as number[],
  earliestTime: null,
  latestTime: null,
};

void test("a request only covers days inside its own range", () => {
  assert.equal(windowCoversDate(baseWindow, "2026-09-01"), true);
  assert.equal(windowCoversDate(baseWindow, "2026-09-10"), true);
  assert.equal(windowCoversDate(baseWindow, "2026-08-31"), false);
  assert.equal(windowCoversDate(baseWindow, "2026-09-11"), false);
});

void test("weekday filters narrow the range without moving it", () => {
  // 2026-09-02 is a Wednesday, 2026-09-04 a Friday.
  assert.equal(weekdayOfDate("2026-09-02"), 3);
  assert.equal(weekdayOfDate("2026-09-04"), 5);

  const wednesdaysAndFridays = { ...baseWindow, daysOfWeek: [3, 5] };
  assert.equal(windowCoversDate(wednesdaysAndFridays, "2026-09-02"), true);
  assert.equal(windowCoversDate(wednesdaysAndFridays, "2026-09-04"), true);
  assert.equal(windowCoversDate(wednesdaysAndFridays, "2026-09-03"), false);
});

void test("time bounds apply to the start of the slot", () => {
  const morning = { ...baseWindow, latestTime: "12:00" };
  assert.equal(windowCoversTime(morning, "09:30"), true);
  assert.equal(windowCoversTime(morning, "12:00"), true);
  assert.equal(windowCoversTime(morning, "12:15"), false);

  const afternoon = { ...baseWindow, earliestTime: "12:00", latestTime: "17:00" };
  assert.equal(windowCoversTime(afternoon, "11:59"), false);
  assert.equal(windowCoversTime(afternoon, "16:00"), true);
  assert.equal(windowCoversTime(afternoon, "17:01"), false);
});

void test("windowDates lists only the days worth checking, from today on", () => {
  const dates = windowDates({ ...baseWindow, daysOfWeek: [3, 5] }, "2026-09-03");
  assert.deepEqual(dates, ["2026-09-04", "2026-09-09"]);
});

void test("windowDates never runs away on a long range", () => {
  const wide = {
    ...baseWindow,
    earliestDate: "2026-09-01",
    latestDate: "2026-12-01",
  };
  assert.equal(windowDates(wide, "2026-09-01", 7).length, 7);
});

void test("a public request needs an e-mail, because that is the only channel", () => {
  const request = {
    serviceIds: [1],
    earliestDate: "2026-09-01",
    latestDate: "2026-09-07",
    daysOfWeek: [],
    name: "Ana Horvat",
    phone: "0912345678",
  };
  assert.equal(publicWaitlistRequestSchema.safeParse(request).success, false);
  assert.equal(
    publicWaitlistRequestSchema.safeParse({
      ...request,
      email: "ana@example.com",
    }).success,
    true,
  );
});

void test("a request cannot end before it starts, or repeat a service", () => {
  const request = {
    serviceIds: [1],
    earliestDate: "2026-09-07",
    latestDate: "2026-09-01",
    daysOfWeek: [],
    name: "Ana",
    phone: "0912345678",
    email: "ana@example.com",
  };
  assert.equal(publicWaitlistRequestSchema.safeParse(request).success, false);
  assert.equal(
    publicWaitlistRequestSchema.safeParse({
      ...request,
      latestDate: "2026-09-10",
      serviceIds: [1, 1],
    }).success,
    false,
  );
  assert.equal(
    publicWaitlistRequestSchema.safeParse({
      ...request,
      latestDate: "2026-09-10",
      earliestTime: "14:00",
      latestTime: "10:00",
    }).success,
    false,
  );
});

void test("staff may record a request without a phone number", () => {
  const parsed = staffWaitlistEntrySchema.safeParse({
    serviceIds: [1],
    earliestDate: "2026-09-01",
    latestDate: "2026-09-07",
    daysOfWeek: [],
    name: "Ana",
    email: "ana@example.com",
  });
  assert.equal(parsed.success, true);
});

void test("stored offer segments are validated, never trusted", () => {
  assert.deepEqual(parseOfferSegments(null), []);
  assert.deepEqual(parseOfferSegments([{ serviceId: "x" }]), []);
  assert.equal(
    parseOfferSegments([
      {
        serviceId: 1,
        workerId: 2,
        startTime: "2026-09-01T08:00:00.000Z",
        endTime: "2026-09-01T09:00:00.000Z",
        duration: 60,
        price: 30,
      },
    ]).length,
    1,
  );
});

void test("a generated slot's own segments survive the Json round trip", () => {
  // Exactly what `generatePublicSlots` produces and the engine stores on the
  // offer: a `PublicGeneratedSegment`, time zone and all.
  const stored = JSON.parse(
    JSON.stringify([
      {
        serviceId: 3,
        workerId: 2,
        startTime: "2026-09-01T08:00:00.000Z",
        endTime: "2026-09-01T09:00:00.000Z",
        timeZone: "Europe/Zagreb",
        duration: 60,
        price: 38,
      },
    ]),
  ) as unknown;

  const segments = parseOfferSegments(stored);
  assert.equal(segments.length, 1);
  assert.equal(segments[0]?.serviceId, 3);
  assert.equal(segments[0]?.workerId, 2);
  assert.equal(segments[0]?.price, 38);
});
