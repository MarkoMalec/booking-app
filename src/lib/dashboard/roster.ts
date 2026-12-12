import type { Prisma } from "@prisma/client";
import { prisma } from "~/lib/prisma";

export const ABSENCE_LABELS: Record<string, string> = {
  VACATION: "Godišnji odmor",
  SICKNESS: "Bolovanje",
  TIME_OFF: "Slobodan dan",
  TRAINING: "Edukacija",
};

/** What `rosterForDate` needs from a shift rule. */
export const SHIFT_RULE_SELECT = {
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
} satisfies Prisma.WorkerShiftSelect;

export const SHIFT_BREAK_SELECT = {
  workerId: true,
  workerShiftId: true,
  dayOfWeek: true,
  startsAt: true,
  endsAt: true,
} satisfies Prisma.WorkerBreakSelect;

/**
 * Everything that decides who works when at one location between `from` and
 * `to`: hours, shift rules, breaks, absences and closures. Feed it to
 * `rosterForDate` from `./capacity`.
 */
export async function loadLocationRoster({
  businessId,
  locationId,
  workerIds,
  from,
  to,
}: {
  businessId: string;
  locationId: string;
  workerIds: number[];
  from: Date;
  to: Date;
}) {
  const [openingHours, shifts, breaks, absences, closures] = await Promise.all([
    prisma.locationOpeningHour.findMany({
      where: { locationId },
      select: {
        dayOfWeek: true,
        opensAt: true,
        closesAt: true,
        isClosed: true,
      },
    }),
    prisma.workerShift.findMany({
      where: { businessId, locationId, workerId: { in: workerIds } },
      select: SHIFT_RULE_SELECT,
    }),
    prisma.workerBreak.findMany({
      where: { businessId, locationId, workerId: { in: workerIds } },
      select: SHIFT_BREAK_SELECT,
    }),
    // An absence without a location keeps the worker away everywhere.
    prisma.workerScheduleException.findMany({
      where: {
        businessId,
        workerId: { in: workerIds },
        OR: [{ locationId }, { locationId: null }],
        startsAt: { lt: to },
        endsAt: { gt: from },
      },
      select: { workerId: true, type: true, startsAt: true, endsAt: true },
    }),
    prisma.locationClosure.findMany({
      where: { locationId, startsAt: { lt: to }, endsAt: { gt: from } },
      select: { startsAt: true, endsAt: true },
    }),
  ]);
  return {
    openingHours: new Map(openingHours.map((hour) => [hour.dayOfWeek, hour])),
    shifts,
    breaks,
    absences,
    closures,
  };
}
