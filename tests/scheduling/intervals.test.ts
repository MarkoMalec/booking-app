import assert from "node:assert/strict";
import test from "node:test";
import {
  intersectIntervals,
  isValidBusinessDate,
  mergeIntervals,
  subtractIntervals,
} from "../../src/lib/scheduling/intervals.ts";

const at = (hour: number, minute = 0) =>
  new Date(Date.UTC(2026, 7, 25, hour, minute));

void test("rejects rolled-over and malformed business dates", () => {
  assert.equal(isValidBusinessDate("2026-02-31"), false);
  assert.equal(isValidBusinessDate("2024-02-29"), true);
  assert.equal(isValidBusinessDate("2026-8-25"), false);
});

void test("merges overlapping and touching shifts", () => {
  const result = mergeIntervals([
    { start: at(13), end: at(17) },
    { start: at(9), end: at(12) },
    { start: at(12), end: at(14) },
  ]);
  assert.deepEqual(result, [{ start: at(9), end: at(17) }]);
});

void test("intersects staff shifts with business opening hours", () => {
  const result = intersectIntervals(
    [{ start: at(9), end: at(17) }],
    [
      { start: at(8), end: at(12) },
      { start: at(13), end: at(18) },
    ],
  );
  assert.deepEqual(result, [
    { start: at(9), end: at(12) },
    { start: at(13), end: at(17) },
  ]);
});

void test("subtracts appointments, breaks, and leave using half-open boundaries", () => {
  const result = subtractIntervals(
    [{ start: at(9), end: at(17) }],
    [
      { start: at(8), end: at(10) },
      { start: at(12), end: at(13) },
      { start: at(16), end: at(18) },
    ],
  );
  assert.deepEqual(result, [
    { start: at(10), end: at(12) },
    { start: at(13), end: at(16) },
  ]);
});

void test("does not treat an adjacent appointment as an overlap", () => {
  const result = subtractIntervals(
    [{ start: at(9), end: at(12) }],
    [{ start: at(12), end: at(13) }],
  );
  assert.deepEqual(result, [{ start: at(9), end: at(12) }]);
});
