import type { SchedulerAvailability } from "@sloth/react-scheduler";
import { fromZonedTime } from "date-fns-tz";
import { prisma } from "../prisma.ts";
import {
  addCalendarDays,
  calendarRangeDates,
  parseCalendarRange,
} from "./calendarRange.ts";
import {
  effectiveShiftRulesForDate,
  weekdayForScheduleDate,
  type PrioritizedShiftRule,
  type ShiftRecurrenceKindValue,
} from "./shiftRecurrence.ts";

type MinuteInterval = { start: number; end: number };

type OpeningHour = {
  dayOfWeek: number;
  opensAt: string;
  closesAt: string;
  isClosed: boolean;
};

type ShiftRule = PrioritizedShiftRule & {
  id: number;
  workerId: number;
  startsAt: string;
  endsAt: string;
  recurrenceKind?: ShiftRecurrenceKindValue | null;
  breakMode: "INHERIT" | "CUSTOM" | "NONE";
};

type ShiftBreak = {
  id: number;
  workerId: number;
  workerShiftId: number | null;
  dayOfWeek: number;
  startsAt: string;
  endsAt: string;
  label: string | null;
};

type LocationClosure = {
  id: number;
  startsAt: Date | string;
  endsAt: Date | string;
  reason: string | null;
};

type ScheduleException = {
  id: number;
  workerId: number;
  startsAt: Date | string;
  endsAt: Date | string;
  reason: string | null;
  type: "VACATION" | "SICKNESS" | "TIME_OFF" | "TRAINING";
};

export interface SchedulerAvailabilitySource {
  dates: string[];
  timeZone: string;
  workerIds: number[];
  openingHours: OpeningHour[];
  closures: LocationClosure[];
  shiftRules: ShiftRule[];
  breaks: ShiftBreak[];
  exceptions: ScheduleException[];
}

function clockMinute(value: string) {
  const [hour = "0", minute = "0"] = value.split(":");
  return Number(hour) * 60 + Number(minute);
}

function mergeMinuteIntervals(intervals: MinuteInterval[]) {
  const sorted = [...intervals]
    .filter((interval) => interval.end > interval.start)
    .sort((left, right) => left.start - right.start);
  const merged: MinuteInterval[] = [];
  for (const interval of sorted) {
    const previous = merged.at(-1);
    if (previous && interval.start <= previous.end) {
      previous.end = Math.max(previous.end, interval.end);
    } else {
      merged.push({ ...interval });
    }
  }
  return merged;
}

function intersectMinuteIntervals(
  intervals: MinuteInterval[],
  boundary: MinuteInterval,
) {
  return mergeMinuteIntervals(
    intervals.map((interval) => ({
      start: Math.max(interval.start, boundary.start),
      end: Math.min(interval.end, boundary.end),
    })),
  );
}

function gapsWithin(boundary: MinuteInterval, available: MinuteInterval[]) {
  const gaps: MinuteInterval[] = [];
  let cursor = boundary.start;
  for (const interval of available) {
    if (interval.start > cursor) {
      gaps.push({ start: cursor, end: interval.start });
    }
    cursor = Math.max(cursor, interval.end);
  }
  if (cursor < boundary.end) {
    gaps.push({ start: cursor, end: boundary.end });
  }
  return gaps;
}

export function buildSchedulerAvailability({
  dates,
  timeZone,
  workerIds,
  openingHours,
  closures,
  shiftRules,
  breaks,
  exceptions,
}: SchedulerAvailabilitySource): SchedulerAvailability[] {
  const availability: SchedulerAvailability[] = [];
  const openingHoursByWeekday = new Map(
    openingHours.map((openingHour) => [openingHour.dayOfWeek, openingHour]),
  );

  for (const date of dates) {
    const weekday = weekdayForScheduleDate(date);
    const dayStart = fromZonedTime(`${date}T00:00:00`, timeZone);
    const dayEnd = fromZonedTime(
      `${addCalendarDays(date, 1)}T00:00:00`,
      timeZone,
    );
    const instantForMinute = (minute: number) => {
      if (minute <= 0) return dayStart;
      if (minute >= 24 * 60) return dayEnd;
      const hour = Math.floor(minute / 60);
      const minutePart = minute % 60;
      return fromZonedTime(
        `${date}T${String(hour).padStart(2, "0")}:${String(minutePart).padStart(2, "0")}:00`,
        timeZone,
      );
    };
    const openingHour = openingHoursByWeekday.get(weekday);
    const openingBoundary =
      openingHour && !openingHour.isClosed
        ? {
            start: clockMinute(openingHour.opensAt),
            end: clockMinute(openingHour.closesAt),
          }
        : null;

    if (!openingBoundary) {
      availability.push({
        id: `location-closed-${date}`,
        start: dayStart,
        end: dayEnd,
        type: "location-closed",
        label: "Lokacija ne radi",
        color: "#64748b",
        priority: 20,
      });
      continue;
    }

    gapsWithin({ start: 0, end: 24 * 60 }, [openingBoundary]).forEach(
      (gap, index) =>
        availability.push({
          id: `outside-opening-hours-${date}-${index}`,
          start: instantForMinute(gap.start),
          end: instantForMinute(gap.end),
          type: "outside-opening-hours",
          label: "Izvan radnog vremena lokacije",
          color: "#aaacb0",
          priority: 10,
        }),
    );

    for (const workerId of workerIds) {
      const activeShifts = effectiveShiftRulesForDate(
        shiftRules.filter((shift) => shift.workerId === workerId),
        date,
      );
      const workingIntervals = intersectMinuteIntervals(
        activeShifts.map((shift) => ({
          start: clockMinute(shift.startsAt),
          end: clockMinute(shift.endsAt),
        })),
        openingBoundary,
      );
      gapsWithin(openingBoundary, workingIntervals).forEach((gap, index) =>
        availability.push({
          id: `worker-shift-gap-${workerId}-${date}-${index}`,
          resourceIds: [workerId],
          start: instantForMinute(gap.start),
          end: instantForMinute(gap.end),
          type: "worker-shift-gap",
          label:
            workingIntervals.length === 0 ? "Slobodan dan" : "Izvan smjene",
          color: "#afb2b6",
          priority: 30,
        }),
      );

      const activeShiftIds = new Set(activeShifts.map((shift) => shift.id));
      const usesDefaultBreaks = activeShifts.some(
        (shift) => shift.breakMode === "INHERIT",
      );
      breaks
        .filter(
          (entry) =>
            entry.workerId === workerId &&
            entry.dayOfWeek === weekday &&
            (entry.workerShiftId
              ? activeShiftIds.has(entry.workerShiftId)
              : usesDefaultBreaks),
        )
        .forEach((entry) =>
          availability.push({
            id: `worker-break-${entry.id}-${date}`,
            resourceIds: [workerId],
            start: instantForMinute(clockMinute(entry.startsAt)),
            end: instantForMinute(clockMinute(entry.endsAt)),
            type: "break",
            label: entry.label ?? "Pauza",
            color: "#b45309",
            priority: 60,
            data: entry,
          }),
        );
    }
  }

  closures.forEach((closure) =>
    availability.push({
      id: `location-closure-${closure.id}`,
      start: closure.startsAt,
      end: closure.endsAt,
      type: "location-closure",
      label: closure.reason ?? "Lokacija ne radi",
      color: "#475569",
      priority: 100,
      data: closure,
    }),
  );

  const exceptionPresentation = {
    VACATION: { label: "Godišnji odmor", color: "#2563eb" },
    SICKNESS: { label: "Bolovanje", color: "#dc2626" },
    TIME_OFF: { label: "Odsutnost", color: "#7c3aed" },
    TRAINING: { label: "Edukacija", color: "#0f766e" },
  } as const;
  exceptions.forEach((exception) => {
    const presentation = exceptionPresentation[exception.type];
    availability.push({
      id: `worker-exception-${exception.id}`,
      resourceIds: [exception.workerId],
      start: exception.startsAt,
      end: exception.endsAt,
      type: exception.type.toLowerCase(),
      label: exception.reason ?? presentation.label,
      color: presentation.color,
      priority: 90,
      data: exception,
    });
  });

  return availability;
}

export async function getSchedulerAvailability(options: {
  businessId: string;
  locationId: string | null;
  workerIds: number[];
  from: string;
  to: string;
  timeZone: string;
}) {
  const { businessId, locationId, workerIds, from, to, timeZone } = options;
  const range = parseCalendarRange(from, to, timeZone);
  if (!range || !locationId) return [];

  const dates = calendarRangeDates(range.from, range.to);
  const weekdays = [...new Set(dates.map(weekdayForScheduleDate))];
  const scheduleStart = new Date(`${range.from}T00:00:00.000Z`);
  const scheduleEnd = new Date(`${range.to}T00:00:00.000Z`);
  const [openingHours, closures, shiftRules, breaks, exceptions] =
    await Promise.all([
      prisma.locationOpeningHour.findMany({
        where: { locationId, dayOfWeek: { in: weekdays } },
      }),
      prisma.locationClosure.findMany({
        where: {
          locationId,
          startsAt: { lt: range.startTime.lt },
          endsAt: { gt: range.startTime.gte },
        },
      }),
      prisma.workerShift.findMany({
        where: {
          businessId,
          locationId,
          workerId: { in: workerIds },
          OR: [{ effectiveTo: null }, { effectiveTo: { gte: scheduleStart } }],
          AND: [
            {
              OR: [
                { effectiveFrom: null },
                { effectiveFrom: { lte: scheduleEnd } },
              ],
            },
          ],
        },
        select: {
          id: true,
          workerId: true,
          dayOfWeek: true,
          startsAt: true,
          endsAt: true,
          effectiveFrom: true,
          effectiveTo: true,
          recurrenceKind: true,
          recurrenceInterval: true,
          recurrenceAnchor: true,
          isPlannerOverride: true,
          breakMode: true,
          createdAt: true,
        },
      }),
      prisma.workerBreak.findMany({
        where: {
          businessId,
          locationId,
          workerId: { in: workerIds },
          dayOfWeek: { in: weekdays },
        },
      }),
      prisma.workerScheduleException.findMany({
        where: {
          businessId,
          workerId: { in: workerIds },
          OR: [{ locationId: null }, { locationId }],
          startsAt: { lt: range.startTime.lt },
          endsAt: { gt: range.startTime.gte },
        },
      }),
    ]);

  return buildSchedulerAvailability({
    dates,
    timeZone,
    workerIds,
    openingHours,
    closures,
    shiftRules,
    breaks,
    exceptions,
  });
}
