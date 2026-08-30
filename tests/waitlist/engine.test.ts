import assert from "node:assert/strict";
import test from "node:test";
import { offerDeadline } from "../../src/lib/waitlist/engine.ts";
import {
  addDays,
  calendarDateString,
  clampWindow,
} from "../../src/lib/waitlist/entries.ts";
import { compareQueuePosition } from "../../src/lib/waitlist/matching.ts";
import {
  DEFAULT_WAITLIST_SETTINGS,
  responseWindowLabel,
  waitlistSettingsFrom,
} from "../../src/lib/waitlist/settings.ts";

const context = {
  minimumLeadMinutes: 60,
  settings: { ...DEFAULT_WAITLIST_SETTINGS, waitlistResponseMinutes: 30 },
};

void test("the response window is what the client gets when the slot is far off", () => {
  const now = new Date("2026-09-01T08:00:00.000Z");
  const deadline = offerDeadline(
    new Date("2026-09-03T10:00:00.000Z"),
    now,
    context,
  );
  assert.equal(deadline?.toISOString(), "2026-09-01T08:30:00.000Z");
});

void test("the deadline never outlives the slot's own booking cut-off", () => {
  const now = new Date("2026-09-01T08:00:00.000Z");
  // The slot starts in 70 minutes and needs 60 minutes' notice, so the client
  // has 10 minutes, not the configured 30.
  const deadline = offerDeadline(
    new Date("2026-09-01T09:10:00.000Z"),
    now,
    context,
  );
  assert.equal(deadline?.toISOString(), "2026-09-01T08:10:00.000Z");
});

void test("a slot that can no longer be booked is not offered at all", () => {
  const now = new Date("2026-09-01T08:00:00.000Z");
  assert.equal(
    offerDeadline(new Date("2026-09-01T08:30:00.000Z"), now, context),
    null,
  );
});

void test("the queue is staff priority first, then longest waiting", () => {
  const older = {
    id: "a",
    priority: 0,
    createdAt: new Date("2026-08-01T00:00:00.000Z"),
  };
  const newer = {
    id: "b",
    priority: 0,
    createdAt: new Date("2026-08-20T00:00:00.000Z"),
  };
  const bumped = {
    id: "c",
    priority: 10,
    createdAt: new Date("2026-08-25T00:00:00.000Z"),
  };
  const entry = (base: typeof older) => ({
    ...base,
    serviceIds: [1],
    workerId: null,
    earliestDate: new Date("2026-09-01T00:00:00.000Z"),
    latestDate: new Date("2026-09-10T00:00:00.000Z"),
    daysOfWeek: [],
    earliestTime: null,
    latestTime: null,
  });

  const order = [entry(newer), entry(older), entry(bumped)]
    .sort(compareQueuePosition)
    .map((candidate) => candidate.id);
  assert.deepEqual(order, ["c", "a", "b"]);
});

void test("a requested window is clamped to what the location can honour", () => {
  const today = "2026-09-01";

  // Starting in the past is pulled forward rather than rejected.
  assert.deepEqual(
    clampWindow({ earliestDate: "2026-08-01", latestDate: "2026-09-05" }, today),
    { earliestDate: today, latestDate: "2026-09-05" },
  );

  // Beyond the horizon is trimmed to the horizon.
  const far = clampWindow(
    { earliestDate: "2026-09-01", latestDate: "2027-06-01" },
    today,
  );
  assert.equal(far?.earliestDate, today);
  assert.equal(far?.latestDate, addDays(today, 45));

  // A window entirely in the past leaves nothing to wait for.
  assert.equal(
    clampWindow({ earliestDate: "2026-08-01", latestDate: "2026-08-20" }, today),
    null,
  );
});

void test("calendar dates survive the round trip through Prisma's Date", () => {
  assert.equal(
    calendarDateString(new Date("2026-09-01T00:00:00.000Z")),
    "2026-09-01",
  );
});

void test("stored settings fall back to safe defaults", () => {
  assert.deepEqual(waitlistSettingsFrom(null), DEFAULT_WAITLIST_SETTINGS);
  assert.equal(waitlistSettingsFrom(null).waitlistEnabled, false);
  assert.equal(
    waitlistSettingsFrom({ waitlistResponseMinutes: -5 })
      .waitlistResponseMinutes,
    DEFAULT_WAITLIST_SETTINGS.waitlistResponseMinutes,
  );
  assert.equal(
    waitlistSettingsFrom({ waitlistMode: "SEQUENTIAL" }).waitlistMode,
    "SEQUENTIAL",
  );
});

void test("the response window reads as Croatian, not as minutes", () => {
  assert.equal(responseWindowLabel(30), "30 minuta");
  assert.equal(responseWindowLabel(60), "1 sat");
  assert.equal(responseWindowLabel(120), "2 sata");
  assert.equal(responseWindowLabel(300), "5 sati");
});

void test("settings are read out of a whole LocationSettings row, not just a clean one", () => {
  // Every caller selects more than the five waiting-list columns; the resolver
  // has to pick them out rather than choke on the rest and fall back to "off".
  const resolved = waitlistSettingsFrom({
    id: "settings-1",
    businessId: "business-a",
    locationId: "location-a",
    bookingHorizonDays: 14,
    minimumLeadMinutes: 60,
    slotIntervalMinutes: 15,
    onlineBookingSlotMode: "ALL",
    multiServiceBookingMode: "SINGLE_SERVICE",
    maxInterServiceWaitMinutes: 0,
    updatedAt: new Date(),
    waitlistEnabled: true,
    waitlistMode: "SEQUENTIAL",
    waitlistResponseMinutes: 45,
    waitlistMaxOffersPerSlot: 4,
    waitlistMaxPerClient: 2,
  });

  assert.equal(resolved.waitlistEnabled, true);
  assert.equal(resolved.waitlistMode, "SEQUENTIAL");
  assert.equal(resolved.waitlistResponseMinutes, 45);
  assert.equal(resolved.waitlistMaxOffersPerSlot, 4);
  assert.equal(resolved.waitlistMaxPerClient, 2);
});
