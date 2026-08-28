import assert from "node:assert/strict";
import test from "node:test";
import {
  calendarRangeDates,
  initialCalendarRange,
  parseCalendarRange,
} from "../../src/lib/scheduling/calendarRange.js";

void test("calendar starts with the current Monday-to-Sunday range", () => {
  assert.deepEqual(initialCalendarRange("2026-08-27"), {
    from: "2026-08-24",
    to: "2026-08-30",
  });
});

void test("calendar range preserves salon dates across a DST transition", () => {
  const range = parseCalendarRange("2026-03-29", "2026-03-29", "Europe/Zagreb");
  assert.equal(range?.startTime.gte.toISOString(), "2026-03-28T23:00:00.000Z");
  assert.equal(range?.startTime.lt.toISOString(), "2026-03-29T22:00:00.000Z");
});

void test("calendar range enumerates every concrete visible date", () => {
  assert.deepEqual(calendarRangeDates("2026-08-24", "2026-08-30"), [
    "2026-08-24",
    "2026-08-25",
    "2026-08-26",
    "2026-08-27",
    "2026-08-28",
    "2026-08-29",
    "2026-08-30",
  ]);
});

void test("calendar rejects rolled-over dates and oversized reads", () => {
  assert.equal(
    parseCalendarRange("2026-02-30", "2026-03-01", "Europe/Zagreb"),
    null,
  );
  assert.equal(
    parseCalendarRange("2026-01-01", "2026-05-01", "Europe/Zagreb"),
    null,
  );
});
