import assert from "node:assert/strict";
import test from "node:test";
import {
  minutesIn,
  rosterForDate,
  rosterMinutesForDates,
  workerWeek,
  type RosterShift,
} from "../../src/lib/dashboard/capacity.ts";
import {
  averageOccupancy,
  buildLoadDays,
  buildTrendPoints,
  occupancyOverDates,
  occupancyPercentage,
  percentChange,
} from "../../src/lib/dashboard/trends.ts";

/**
 * The dashboard's two derived series. Zagreb is two hours ahead of UTC in
 * September, so every instant below is written in UTC and lands on the local
 * day the assertion names.
 */

const TIMEZONE = "Europe/Zagreb";
const TODAY = "2026-09-03";

const segment = (
  id: string,
  bookingId: string | null,
  startIso: string,
  minutes: number,
  price: number | null = null,
) => ({
  id,
  bookingId,
  startTime: new Date(startIso),
  endTime: new Date(Date.parse(startIso) + minutes * 60_000),
  price,
});

const shift = (workerId: number, id: number): RosterShift => ({
  id,
  workerId,
  dayOfWeek: 5,
  startsAt: "09:00",
  endsAt: "17:00",
  breakMode: "NONE",
  recurrenceKind: "WEEKLY",
  recurrenceInterval: 1,
});

const OPENING = { opensAt: "09:00", closesAt: "17:00", isClosed: false };

void test("a closed location contributes no capacity to the roster", () => {
  const roster = rosterForDate({
    date: "2026-09-04",
    timezone: TIMEZONE,
    workerIds: [1],
    shifts: [shift(1, 1)],
    breaks: [],
    absences: [],
    closures: [],
    openingHour: { ...OPENING, isClosed: true },
  });

  assert.equal(roster.size, 0);
});

void test("a location closure comes off the roster the way a break does", () => {
  const roster = rosterForDate({
    date: "2026-09-04",
    timezone: TIMEZONE,
    workerIds: [1],
    shifts: [shift(1, 1)],
    breaks: [],
    absences: [],
    closures: [
      {
        startsAt: new Date("2026-09-04T10:00:00.000Z"),
        endsAt: new Date("2026-09-04T11:00:00.000Z"),
      },
    ],
    openingHour: OPENING,
  });

  assert.equal(minutesIn(roster.get(1) ?? []), 420);
});

void test("a weekday with no opening hours on file is closed, not open all day", () => {
  const minutes = rosterMinutesForDates({
    dates: ["2026-09-04", "2026-09-05"],
    timezone: TIMEZONE,
    workerIds: [1, 2],
    shifts: [shift(1, 1), shift(2, 2)],
    breaks: [],
    absences: [],
    closures: [],
    openingHours: new Map([[5, OPENING]]),
  });

  assert.equal(minutes.get("2026-09-04"), 960);
  assert.equal(minutes.get("2026-09-05"), 0);
});

void test("a multi-service booking is one visit but all of its minutes", () => {
  const [, tomorrow] = buildLoadDays({
    todayDate: TODAY,
    days: 2,
    timezone: TIMEZONE,
    segments: [
      segment("a", "booking-1", "2026-09-04T08:00:00.000Z", 60),
      segment("b", "booking-1", "2026-09-04T09:00:00.000Z", 30),
      segment("c", null, "2026-09-04T12:00:00.000Z", 60),
    ],
    capacityByDate: new Map([["2026-09-04", 480]]),
  });

  assert.equal(tomorrow?.visits, 2);
  assert.equal(tomorrow?.bookedMinutes, 150);
  assert.equal(tomorrow?.occupancy, 31);
  assert.equal(tomorrow?.isClosed, false);
});

void test("labels the fourteen days in Croatian without repeating the year", () => {
  const [today, tomorrow] = buildLoadDays({
    todayDate: TODAY,
    days: 2,
    timezone: TIMEZONE,
    segments: [],
    capacityByDate: null,
  });

  assert.equal(today?.isToday, true);
  assert.equal(tomorrow?.weekday, "pet");
  assert.equal(tomorrow?.dayNumber, "4.");
  assert.equal(tomorrow?.dayLabel, "04.09.");
  assert.equal(tomorrow?.titleLabel, "Petak, 4. rujna");
});

void test("an unknown roster reads as unknown, an empty one as closed", () => {
  const [unknown] = buildLoadDays({
    todayDate: TODAY,
    days: 1,
    timezone: TIMEZONE,
    segments: [],
    capacityByDate: null,
  });
  const [closed] = buildLoadDays({
    todayDate: TODAY,
    days: 1,
    timezone: TIMEZONE,
    segments: [],
    capacityByDate: new Map([[TODAY, 0]]),
  });

  assert.equal(unknown?.occupancy, null);
  assert.equal(unknown?.isClosed, false);
  assert.equal(closed?.occupancy, null);
  assert.equal(closed?.isClosed, true);
});

void test("an overbooked day reads as full rather than as 130%", () => {
  assert.equal(occupancyPercentage(624, 480), 100);
  assert.equal(occupancyPercentage(240, 480), 50);
  assert.equal(occupancyPercentage(240, 0), null);
});

void test("a period's occupancy weighs hours, not days", () => {
  // One busy hour on a one-hour day must not outweigh an empty ten-hour day.
  assert.equal(
    averageOccupancy([
      { bookedMinutes: 60, availableMinutes: 60 },
      { bookedMinutes: 60, availableMinutes: 600 },
    ]),
    18,
  );
  assert.equal(averageOccupancy([]), null);
});

void test("occupancy over past dates ignores days nobody worked", () => {
  const occupancy = occupancyOverDates({
    dates: ["2026-09-01", "2026-09-02"],
    timezone: TIMEZONE,
    segments: [segment("a", null, "2026-09-01T08:00:00.000Z", 120)],
    capacityByDate: new Map([
      ["2026-09-01", 480],
      ["2026-09-02", 0],
    ]),
  });

  assert.equal(occupancy, 25);
});

void test("the trend ends today and reads the local day, not the UTC one", () => {
  const points = buildTrendPoints({
    todayDate: TODAY,
    days: 3,
    timezone: TIMEZONE,
    currency: "EUR",
    segments: [
      // 00:30 on the 3rd in Zagreb, still the 2nd in UTC.
      segment("a", null, "2026-09-02T22:30:00.000Z", 60, 40),
      segment("b", null, "2026-09-03T07:00:00.000Z", 60, 27.5),
    ],
  });

  assert.deepEqual(
    points.map((point) => point.date),
    ["2026-09-01", "2026-09-02", TODAY],
  );
  assert.equal(points.at(-1)?.visits, 2);
  assert.equal(points.at(-1)?.revenue, 67.5);
  assert.equal(points[0]?.visitsCaption, "uto 01.09. · 0 termina");
});

void test("no comparison is claimed against a week that had nothing", () => {
  assert.equal(percentChange(120, 100), 20);
  assert.equal(percentChange(80, 100), -20);
  assert.equal(percentChange(120, 0), null);
});

void test("a worker's week adds up Monday to Sunday and keeps today's hours", () => {
  // 2026-09-03 is a Thursday; the shift is every Friday 09–17.
  const week = workerWeek({
    today: TODAY,
    timezone: TIMEZONE,
    workerIds: [1, 2],
    shifts: [shift(1, 1)],
    breaks: [],
    absences: [],
    closures: [],
    openingHours: new Map([
      [5, OPENING],
      [4, OPENING],
    ]),
  });

  assert.equal(week.get(1)?.weekMinutes, 480);
  assert.equal(week.get(1)?.today.length, 0);
  assert.equal(week.get(2)?.weekMinutes, 0);
});
