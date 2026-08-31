import assert from "node:assert/strict";
import test from "node:test";
import {
  normalizeWeek,
  WEEK_ORDER,
  weekHasError,
} from "../../src/lib/setup-wizard/week.js";

void test("a week always comes back as seven rows, Monday first", () => {
  const week = normalizeWeek([]);
  assert.equal(week.length, 7);
  assert.deepEqual(
    week.map((day) => day.dayOfWeek),
    [...WEEK_ORDER],
  );
  assert.ok(week.every((day) => day.isClosed));
});

void test("days that exist keep their hours; the rest fill in as closed", () => {
  const week = normalizeWeek([
    { dayOfWeek: 3, opensAt: "08:30", closesAt: "16:00", isClosed: false },
  ]);
  const wednesday = week.find((day) => day.dayOfWeek === 3);
  assert.deepEqual(wednesday, {
    dayOfWeek: 3,
    opensAt: "08:30",
    closesAt: "16:00",
    isClosed: false,
  });
  assert.equal(week.filter((day) => !day.isClosed).length, 1);
});

void test("a week with nothing open is refused", () => {
  assert.ok(weekHasError(normalizeWeek([])));
});

void test("an end before its start is refused, and the day is named", () => {
  const error = weekHasError(
    normalizeWeek([
      { dayOfWeek: 5, opensAt: "17:00", closesAt: "09:00", isClosed: false },
    ]),
  );
  assert.ok(error?.startsWith("Petak"));
});

void test("closed days are not checked for sane hours", () => {
  const week = normalizeWeek([
    { dayOfWeek: 1, opensAt: "09:00", closesAt: "17:00", isClosed: false },
    { dayOfWeek: 0, opensAt: "20:00", closesAt: "06:00", isClosed: true },
  ]);
  assert.equal(weekHasError(week), null);
});
