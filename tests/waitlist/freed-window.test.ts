import assert from "node:assert/strict";
import test from "node:test";
import {
  narrowToFreedWindow,
  slotFitsFreedWindow,
} from "../../src/lib/waitlist/freedWindow.ts";

const freed = {
  startTime: new Date("2026-12-11T14:00:00.000Z"),
  endTime: new Date("2026-12-11T14:45:00.000Z"),
  workerId: 3,
};

void test("a slot starting inside the freed window with the same worker fits", () => {
  assert.equal(
    slotFitsFreedWindow(
      { startTime: "2026-12-11T14:00:00.000Z", workerId: 3 },
      freed,
    ),
    true,
  );
  assert.equal(
    slotFitsFreedWindow(
      { startTime: "2026-12-11T14:30:00.000Z", workerId: 3 },
      freed,
    ),
    true,
  );
});

void test("another worker, or a start at or after the end, does not fit", () => {
  assert.equal(
    slotFitsFreedWindow(
      { startTime: "2026-12-11T14:00:00.000Z", workerId: 4 },
      freed,
    ),
    false,
  );
  assert.equal(
    slotFitsFreedWindow(
      { startTime: "2026-12-11T14:45:00.000Z", workerId: 3 },
      freed,
    ),
    false,
  );
});

void test("a request is narrowed to the freed window and its worker", () => {
  const window = { firstStart: "15:00", lastStart: "15:44", workerId: 3 };
  assert.deepEqual(
    narrowToFreedWindow(
      { workerId: null, earliestTime: "14:00", latestTime: null },
      window,
    ),
    { workerId: 3, earliestTime: "15:00", latestTime: "15:44" },
  );
  assert.equal(
    narrowToFreedWindow(
      { workerId: null, earliestTime: "16:00", latestTime: null },
      window,
    ),
    null,
  );
  assert.equal(
    narrowToFreedWindow(
      { workerId: 4, earliestTime: null, latestTime: null },
      window,
    ),
    null,
  );
});
