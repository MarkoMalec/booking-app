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
  const [workers, shiftRows, presets, openingHours] = await Promise.all([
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
  ]);

  const shifts = shiftRows.map((shift) => ({
    ...shift,
    effectiveFrom: shift.effectiveFrom?.toISOString() ?? null,
    effectiveTo: shift.effectiveTo?.toISOString() ?? null,
    recurrenceAnchor: shift.recurrenceAnchor?.toISOString() ?? null,
    createdAt: shift.createdAt.toISOString(),
  }));

  return { from, to, workers, shifts, presets, openingHours };
}

export type ShiftPlannerData = Awaited<ReturnType<typeof getShiftPlannerData>>;
