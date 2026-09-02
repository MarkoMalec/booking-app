import assert from "node:assert/strict";
import test from "node:test";
import {
  occupancyOverlaps,
  occupiedIntervals,
  resolveUnattendedWindow,
  unattendedPhases,
  unattendedWindowApplies,
} from "../../src/lib/scheduling/unattendedWindow.ts";

const at = (hour: number, minute = 0) =>
  new Date(Date.UTC(2026, 7, 25, hour, minute));

const colouring = {
  unattendedOffsetMinutes: 20,
  unattendedDurationMinutes: 40,
};

void test("splits a 90 minute service into work, free window and work", () => {
  assert.deepEqual(unattendedPhases(colouring, 90), {
    attendedBeforeMinutes: 20,
    unattendedMinutes: 40,
    attendedAfterMinutes: 30,
  });
});

void test("an unset window produces no phases", () => {
  assert.equal(
    unattendedPhases(
      { unattendedOffsetMinutes: null, unattendedDurationMinutes: null },
      90,
    ),
    null,
  );
});

void test("a shorter effective duration only shortens the closing work", () => {
  assert.deepEqual(unattendedPhases(colouring, 70), {
    attendedBeforeMinutes: 20,
    unattendedMinutes: 40,
    attendedAfterMinutes: 10,
  });
});

void test("the window is dropped when the worker could not come back", () => {
  assert.equal(unattendedWindowApplies(colouring, 64), false);
  assert.equal(unattendedWindowApplies(colouring, 65), true);
});

void test("resolves the window to instants for one appointment", () => {
  assert.deepEqual(
    resolveUnattendedWindow({
      startTime: at(14),
      durationMinutes: 90,
      rule: colouring,
    }),
    { unattendedStartsAt: at(14, 20), unattendedEndsAt: at(15) },
  );
});

void test("a duration override that breaks the window resolves to nothing", () => {
  assert.equal(
    resolveUnattendedWindow({
      startTime: at(14),
      durationMinutes: 60,
      rule: colouring,
    }),
    null,
  );
});

void test("an appointment without a snapshot occupies its whole range", () => {
  assert.deepEqual(
    occupiedIntervals({ startTime: at(14), endTime: at(15, 30) }),
    [{ start: at(14), end: at(15, 30) }],
  );
});

void test("an appointment with a snapshot occupies the work either side", () => {
  assert.deepEqual(
    occupiedIntervals({
      startTime: at(14),
      endTime: at(15, 30),
      unattendedStartsAt: at(14, 20),
      unattendedEndsAt: at(15),
    }),
    [
      { start: at(14), end: at(14, 20) },
      { start: at(15), end: at(15, 30) },
    ],
  );
});

void test("a snapshot outside its own appointment falls back to fully busy", () => {
  assert.deepEqual(
    occupiedIntervals({
      startTime: at(14),
      endTime: at(15, 30),
      unattendedStartsAt: at(14, 20),
      unattendedEndsAt: at(15, 30),
    }),
    [{ start: at(14), end: at(15, 30) }],
  );
});

void test("a visit inside the free window does not need the worker", () => {
  const colour = {
    startTime: at(14),
    endTime: at(15, 30),
    unattendedStartsAt: at(14, 20),
    unattendedEndsAt: at(15),
  };
  assert.equal(
    occupancyOverlaps(colour, {
      startTime: at(14, 25),
      endTime: at(14, 55),
    }),
    false,
  );
  assert.equal(
    occupancyOverlaps(colour, {
      startTime: at(14, 50),
      endTime: at(15, 20),
    }),
    true,
  );
  assert.equal(
    occupancyOverlaps(colour, { startTime: at(14, 10), endTime: at(14, 40) }),
    true,
  );
});

void test("two free windows on the same worker may share their middles", () => {
  assert.equal(
    occupancyOverlaps(
      {
        startTime: at(14),
        endTime: at(15, 30),
        unattendedStartsAt: at(14, 20),
        unattendedEndsAt: at(15),
      },
      {
        startTime: at(14, 20),
        endTime: at(15, 50),
        unattendedStartsAt: at(14, 40),
        unattendedEndsAt: at(15, 40),
      },
    ),
    false,
  );
});
