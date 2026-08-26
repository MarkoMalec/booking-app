import assert from "node:assert/strict";
import test from "node:test";
import {
  compareSlotQuality,
  measureSlotQuality,
  shouldExposeOnlineSlot,
} from "../../src/lib/scheduling/slotRanking.js";

const at = (minutes: number) => new Date(Date.UTC(2026, 7, 25, 9, minutes));

void test("exact fits outrank candidates that strand a short fragment", () => {
  const exactFit = measureSlotQuality({
    intervalStart: at(0),
    intervalEnd: at(130),
    start: at(0),
    end: at(130),
    shortestServiceMinutes: 30,
    bookedMinutes: 60,
    hasOptimizationAnchor: true,
    workerId: 2,
  });
  const strandedGap = measureSlotQuality({
    intervalStart: at(0),
    intervalEnd: at(130),
    start: at(10),
    end: at(130),
    shortestServiceMinutes: 30,
    bookedMinutes: 60,
    hasOptimizationAnchor: true,
    workerId: 2,
  });

  assert.equal(exactFit.unfillableFragmentCount, 0);
  assert.equal(exactFit.boundaryTouches, 2);
  assert.equal(strandedGap.unfillableMinutes, 10);
  assert.ok(compareSlotQuality(exactFit, strandedGap) < 0);
});

void test("balanced ranking uses daily load only after gap quality", () => {
  const lessLoaded = measureSlotQuality({
    intervalStart: at(0),
    intervalEnd: at(180),
    start: at(0),
    end: at(60),
    shortestServiceMinutes: 30,
    bookedMinutes: 60,
    hasOptimizationAnchor: true,
    workerId: 3,
  });
  const moreLoaded = { ...lessLoaded, bookedMinutes: 180, workerId: 2 };

  assert.ok(compareSlotQuality(lessLoaded, moreLoaded) < 0);
});

void test("strict mode keeps boundary slots but falls back to all on an unanchored segment", () => {
  const interior = measureSlotQuality({
    intervalStart: at(0),
    intervalEnd: at(180),
    start: at(30),
    end: at(90),
    shortestServiceMinutes: 30,
    bookedMinutes: 0,
    hasOptimizationAnchor: true,
    workerId: 2,
  });
  const boundary = { ...interior, busyBoundaryTouches: 1 };
  const emptySegment = { ...interior, hasOptimizationAnchor: false };

  assert.equal(shouldExposeOnlineSlot("ELIMINATE_GAPS", interior), false);
  assert.equal(shouldExposeOnlineSlot("ELIMINATE_GAPS", boundary), true);
  assert.equal(shouldExposeOnlineSlot("ELIMINATE_GAPS", emptySegment), true);
  assert.equal(shouldExposeOnlineSlot("REDUCE_GAPS", interior), true);
});
