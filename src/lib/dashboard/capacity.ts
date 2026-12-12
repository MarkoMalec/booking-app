import { fromZonedTime } from "date-fns-tz";
import { addCalendarDays } from "../scheduling/calendarRange.ts";
import {
  intersectIntervals,
  mergeIntervals,
  subtractIntervals,
  type Interval,
} from "../scheduling/intervals.ts";
import {
  effectiveShiftRulesForDate,
  weekdayForScheduleDate,
  type PrioritizedShiftRule,
} from "../scheduling/shiftRecurrence.ts";

/**
 * How many hours the team is actually on the floor on one date.
 *
 * Occupancy is only worth showing if the denominator is the roster that
 * survives everything: the shift has to fall inside the location's opening
 * hours, breaks come off it, and a worker on holiday contributes nothing. The
 * same reductions the scheduler paints as unavailable blocks, expressed as the
 * positive intervals that remain.
 */

const DAY_MINUTES = 24 * 60;

export type RosterShift = PrioritizedShiftRule & {
  id: number;
  workerId: number;
  startsAt: string;
  endsAt: string;
  breakMode: "INHERIT" | "CUSTOM" | "NONE";
};

export type RosterBreak = {
  workerId: number;
  workerShiftId: number | null;
  dayOfWeek: number;
  startsAt: string;
  endsAt: string;
};

export type RosterAbsence = {
  workerId: number;
  startsAt: Date;
  endsAt: Date;
};

/** A day the whole location is shut -- a holiday, a renovation. */
export type RosterClosure = {
  startsAt: Date;
  endsAt: Date;
};

export type RosterOpeningHour = {
  opensAt: string;
  closesAt: string;
  isClosed: boolean;
};

function clockMinutes(value: string) {
  const [hour = "0", minute = "0"] = value.split(":");
  return Number(hour) * 60 + Number(minute);
}

function instantAt(date: string, timezone: string, minute: number) {
  const clamped = Math.max(0, Math.min(DAY_MINUTES, minute));
  if (clamped >= DAY_MINUTES) {
    return fromZonedTime(`${addCalendarDays(date, 1)}T00:00:00`, timezone);
  }
  const hour = String(Math.floor(clamped / 60)).padStart(2, "0");
  const rest = String(clamped % 60).padStart(2, "0");
  return fromZonedTime(`${date}T${hour}:${rest}:00`, timezone);
}

export function minutesIn(intervals: Interval[]) {
  return intervals.reduce(
    (total, interval) =>
      total + (interval.end.getTime() - interval.start.getTime()) / 60_000,
    0,
  );
}

/**
 * Working intervals per worker for `date`, empty for anyone who is off.
 *
 * A missing opening-hour row means closed, exactly as the scheduler treats it,
 * so an unconfigured weekday never inflates capacity.
 */
export function rosterForDate({
  date,
  timezone,
  workerIds,
  shifts,
  breaks,
  absences,
  closures,
  openingHour,
}: {
  date: string;
  timezone: string;
  workerIds: number[];
  shifts: RosterShift[];
  breaks: RosterBreak[];
  absences: RosterAbsence[];
  closures: RosterClosure[];
  openingHour: RosterOpeningHour | null;
}): Map<number, Interval[]> {
  const roster = new Map<number, Interval[]>();
  if (!openingHour || openingHour.isClosed) return roster;

  const weekday = weekdayForScheduleDate(date);
  const openWindow: Interval = {
    start: instantAt(date, timezone, clockMinutes(openingHour.opensAt)),
    end: instantAt(date, timezone, clockMinutes(openingHour.closesAt)),
  };
  if (openWindow.end <= openWindow.start) return roster;

  for (const workerId of workerIds) {
    const activeShifts = effectiveShiftRulesForDate(
      shifts.filter((shift) => shift.workerId === workerId),
      date,
    );
    if (!activeShifts.length) continue;

    const activeShiftIds = new Set(activeShifts.map((shift) => shift.id));
    const usesDefaultBreaks = activeShifts.some(
      (shift) => shift.breakMode === "INHERIT",
    );
    const working = intersectIntervals(
      mergeIntervals(
        activeShifts.map((shift) => ({
          start: instantAt(date, timezone, clockMinutes(shift.startsAt)),
          end: instantAt(date, timezone, clockMinutes(shift.endsAt)),
        })),
      ),
      [openWindow],
    );
    const excluded: Interval[] = [
      ...breaks
        .filter(
          (entry) =>
            entry.workerId === workerId &&
            entry.dayOfWeek === weekday &&
            (entry.workerShiftId
              ? activeShiftIds.has(entry.workerShiftId)
              : usesDefaultBreaks),
        )
        .map((entry) => ({
          start: instantAt(date, timezone, clockMinutes(entry.startsAt)),
          end: instantAt(date, timezone, clockMinutes(entry.endsAt)),
        })),
      ...absences
        .filter((absence) => absence.workerId === workerId)
        .map((absence) => ({ start: absence.startsAt, end: absence.endsAt })),
      ...closures.map((closure) => ({
        start: closure.startsAt,
        end: closure.endsAt,
      })),
    ];

    const available = subtractIntervals(working, excluded);
    if (available.length) roster.set(workerId, available);
  }

  return roster;
}

/**
 * Bookable minutes per date, the denominator every occupancy figure divides by.
 *
 * A weekday with no opening-hour row is closed rather than open all day, which
 * is why the map is looked up instead of defaulted -- the same reading the
 * scheduler applies when it refuses to offer slots there.
 */
export function rosterMinutesForDates({
  dates,
  timezone,
  workerIds,
  shifts,
  breaks,
  absences,
  closures,
  openingHours,
}: {
  dates: string[];
  timezone: string;
  workerIds: number[];
  shifts: RosterShift[];
  breaks: RosterBreak[];
  absences: RosterAbsence[];
  closures: RosterClosure[];
  openingHours: Map<number, RosterOpeningHour>;
}): Map<string, number> {
  const minutes = new Map<string, number>();

  for (const date of dates) {
    const roster = rosterForDate({
      date,
      timezone,
      workerIds,
      shifts,
      breaks,
      absences,
      closures,
      openingHour: openingHours.get(weekdayForScheduleDate(date)) ?? null,
    });
    minutes.set(
      date,
      [...roster.values()].reduce(
        (total, intervals) => total + minutesIn(intervals),
        0,
      ),
    );
  }

  return minutes;
}

/**
 * Each worker's day and week: today's working intervals and the minutes they
 * work from Monday to Sunday of today's week, for the team list.
 */
export function workerWeek({
  today,
  timezone,
  workerIds,
  shifts,
  breaks,
  absences,
  closures,
  openingHours,
}: {
  today: string;
  timezone: string;
  workerIds: number[];
  shifts: RosterShift[];
  breaks: RosterBreak[];
  absences: RosterAbsence[];
  closures: RosterClosure[];
  openingHours: Map<number, RosterOpeningHour>;
}) {
  const monday = addCalendarDays(
    today,
    -((weekdayForScheduleDate(today) + 6) % 7),
  );
  const result = new Map(
    workerIds.map((id) => [id, { today: [] as Interval[], weekMinutes: 0 }]),
  );
  for (let offset = 0; offset < 7; offset += 1) {
    const date = addCalendarDays(monday, offset);
    const roster = rosterForDate({
      date,
      timezone,
      workerIds,
      shifts,
      breaks,
      absences,
      closures,
      openingHour: openingHours.get(weekdayForScheduleDate(date)) ?? null,
    });
    for (const [workerId, intervals] of roster) {
      const entry = result.get(workerId)!;
      entry.weekMinutes += minutesIn(intervals);
      if (date === today) entry.today = intervals;
    }
  }
  return result;
}
