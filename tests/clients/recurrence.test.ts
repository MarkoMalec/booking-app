import assert from "node:assert/strict";
import test from "node:test";
import { formatInTimeZone } from "date-fns-tz";
import { buildRecurringStarts } from "../../src/lib/clients/recurrence.js";

void test("weekly appointment copies keep the same salon wall-clock time across DST", () => {
  const starts = buildRecurringStarts({
    firstStart: "2026-10-18T08:00:00.000Z",
    timezone: "Europe/Zagreb",
    intervalWeeks: 1,
    count: 3,
  });

  assert.deepEqual(
    starts.map((start) =>
      formatInTimeZone(start, "Europe/Zagreb", "yyyy-MM-dd HH:mm"),
    ),
    ["2026-10-18 10:00", "2026-10-25 10:00", "2026-11-01 10:00"],
  );
});
