import { fromZonedTime } from "date-fns-tz";
import { prisma } from "~/lib/prisma";
import {
  formatScheduleDate,
  weekdayForScheduleDate,
} from "~/lib/scheduling/shiftRecurrence";

const DAY_MS = 86_400_000;

function databaseDate(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

function addDays(value: string, amount: number): string {
  return formatScheduleDate(
    new Date(databaseDate(value).getTime() + amount * DAY_MS),
  );
}

export function plannerWeekRange(today: string) {
  const from = addDays(today, -((weekdayForScheduleDate(today) + 6) % 7));
  return { from, to: addDays(from, 6) };
}

function workerAtLocationWhere(locationId: string, now: Date) {
  return {
    OR: [
      {
        locationAssignments: {
          some: {
            locationId,
            startsAt: { lte: now },
            OR: [{ endsAt: null }, { endsAt: { gt: now } }],
          },
        },
      },
      {
        transfers: {
          some: {
            destinationLocationId: locationId,
            status: "APPROVED" as const,
            startsAt: { lte: now },
            endsAt: { gt: now },
          },
        },
      },
    ],
  };
}

export async function getShiftPlannerData({
  businessId,
  locationId,
  from,
  to,
}: {
  businessId: string;
  locationId: string;
  from: string;
  to: string;
}) {
  const now = new Date();
  const fromDate = databaseDate(from);
  const toDate = databaseDate(to);
  const [workers, shiftRows, presets, openingHours, location, exceptions, closures] = await Promise.all([
    prisma.worker.findMany({
      relationLoadStrategy: "join",
      where: {
        businessId,
        status: "ACTIVE",
        ...workerAtLocationWhere(locationId, now),
      },
      select: {
        id: true,
        color: true,
        user: { select: { name: true, image: true } },
      },
      orderBy: { user: { name: "asc" } },
    }),
    prisma.workerShift.findMany({
      relationLoadStrategy: "join",
      where: {
        businessId,
        locationId,
        AND: [
          {
            OR: [{ effectiveFrom: null }, { effectiveFrom: { lte: toDate } }],
          },
          {
            OR: [{ effectiveTo: null }, { effectiveTo: { gte: fromDate } }],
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
        shiftPresetId: true,
        isPlannerOverride: true,
        breakMode: true,
        note: true,
        createdAt: true,
        breaks: {
          select: { id: true, startsAt: true, endsAt: true, label: true },
          orderBy: { startsAt: "asc" },
        },
        worker: { select: { user: { select: { name: true } } } },
        shiftPreset: {
          select: { id: true, name: true, color: true, isActive: true },
        },
      },
      orderBy: [{ startsAt: "asc" }, { workerId: "asc" }],
    }),
    prisma.shiftPreset.findMany({
      where: { businessId, locationId },
      orderBy: [{ isActive: "desc" }, { sortOrder: "asc" }, { name: "asc" }],
      select: {
        id: true,
        name: true,
        startsAt: true,
        endsAt: true,
        color: true,
        isActive: true,
        sortOrder: true,
      },
    }),
    // Opening hours travel with the planner so the grid can show the shift the
    // location actually allows, not the raw template.
    prisma.locationOpeningHour.findMany({
      where: { locationId },
      orderBy: { dayOfWeek: "asc" },
      select: {
        dayOfWeek: true,
        opensAt: true,
        closesAt: true,
        isClosed: true,
      },
    }),
    prisma.location.findUniqueOrThrow({
      where: { id: locationId },
      select: { timezone: true },
    }),
    // An absence without a location keeps the worker away everywhere.
    prisma.workerScheduleException.findMany({
      where: {
        businessId,
        OR: [{ locationId }, { locationId: null }],
        startsAt: { lt: databaseDate(addDays(to, 2)) },
        endsAt: { gt: databaseDate(addDays(from, -1)) },
      },
      select: { id: true, workerId: true, type: true, startsAt: true, endsAt: true, reason: true },
    }),
    prisma.locationClosure.findMany({
      where: {
        locationId,
        startsAt: { lt: databaseDate(addDays(to, 2)) },
        endsAt: { gt: databaseDate(addDays(from, -1)) },
      },
      select: { startsAt: true, endsAt: true, reason: true },
    }),
  ]);

  // A day counts only when the range covers its whole opening window (the
  // whole day when closed). shortcut: partial-day absences and closures are
  // left out of the planner; booking availability still honours them.
  const hoursByDay = new Map(openingHours.map((hour) => [hour.dayOfWeek, hour]));
  const dayWindow = (date: string) => {
    const hours = hoursByDay.get(weekdayForScheduleDate(date));
    const open = hours && !hours.isClosed;
    return {
      start: fromZonedTime(`${date}T${open ? hours.opensAt : "00:00"}`, location.timezone),
      end: open
        ? fromZonedTime(`${date}T${hours.closesAt}`, location.timezone)
        : fromZonedTime(`${addDays(date, 1)}T00:00`, location.timezone),
    };
  };
  const coveredDates = (range: { startsAt: Date; endsAt: Date }) => {
    const dates: string[] = [];
    for (let date = from; date <= to; date = addDays(date, 1)) {
      const window = dayWindow(date);
      if (range.startsAt <= window.start && range.endsAt >= window.end) dates.push(date);
    }
    return dates;
  };
  const absences = exceptions.flatMap((exception) => {
    // Consecutive covered days become one entry, so the grid draws one block.
    const runs: { startDate: string; endDate: string }[] = [];
    for (const date of coveredDates(exception)) {
      const last = runs.at(-1);
      if (last && addDays(last.endDate, 1) === date) last.endDate = date;
      else runs.push({ startDate: date, endDate: date });
    }
    return runs.map((run) => ({
      id: `${exception.id}:${run.startDate}`,
      workerId: exception.workerId,
      type: exception.type,
      reason: exception.reason,
      ...run,
    }));
  });
  const closedDates = closures.flatMap((closure) =>
    coveredDates(closure).map((date) => ({ date, reason: closure.reason })),
  );

  const shifts = shiftRows.map((shift) => ({
    ...shift,
    effectiveFrom: shift.effectiveFrom?.toISOString() ?? null,
    effectiveTo: shift.effectiveTo?.toISOString() ?? null,
    recurrenceAnchor: shift.recurrenceAnchor?.toISOString() ?? null,
    createdAt: shift.createdAt.toISOString(),
  }));

  return {
    from,
    to,
    timezone: location.timezone,
    workers,
    shifts,
    presets,
    openingHours,
    absences,
    closedDates,
  };
}

export type ShiftPlannerData = Awaited<ReturnType<typeof getShiftPlannerData>>;
