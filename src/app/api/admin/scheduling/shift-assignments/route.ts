import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { formatInTimeZone, fromZonedTime } from "date-fns-tz";
import { requireLocationPermission } from "~/lib/api/authorization";
import { PERMISSIONS } from "~/lib/authorization/permissions";
import { prisma } from "~/lib/prisma";
import {
  shiftAssignmentSchema,
  shiftPlannerRangeSchema,
} from "~/lib/scheduling/contracts";
import {
  formatScheduleDate,
  isShiftActiveOnDate,
  weekdayForScheduleDate,
} from "~/lib/scheduling/shiftRecurrence";

function databaseDate(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

function addScheduleDays(value: string, amount: number): string {
  return formatScheduleDate(
    new Date(databaseDate(value).getTime() + amount * 86_400_000),
  );
}

type AssignmentPattern = {
  effectiveFrom: string;
  effectiveTo: string | null;
  recurrenceKind: "WEEKLY" | "DAILY";
  recurrenceInterval: number;
  daysOfWeek: number[];
};

function patternOccursOn(pattern: AssignmentPattern, date: string): boolean {
  const dayOfWeek = weekdayForScheduleDate(date);
  if (
    pattern.recurrenceKind === "WEEKLY" &&
    !pattern.daysOfWeek.includes(dayOfWeek)
  ) {
    return false;
  }
  return isShiftActiveOnDate(
    {
      dayOfWeek,
      effectiveFrom: pattern.effectiveFrom,
      effectiveTo: pattern.effectiveTo,
      recurrenceKind: pattern.recurrenceKind,
      recurrenceInterval: pattern.recurrenceInterval,
      recurrenceAnchor: pattern.effectiveFrom,
    },
    date,
  );
}

function occurrenceDates(pattern: AssignmentPattern): string[] {
  const dates: string[] = [];
  const lastDate =
    pattern.effectiveTo ?? addScheduleDays(pattern.effectiveFrom, 370);
  for (
    let date = pattern.effectiveFrom;
    date <= lastDate;
    date = addScheduleDays(date, 1)
  ) {
    if (patternOccursOn(pattern, date)) dates.push(date);
    if (!pattern.effectiveTo && dates.length > 0) break;
  }
  return dates;
}

function eligibilityCovers(
  interval: { startsAt: Date; endsAt: Date | null },
  startsAt: Date,
  endsAt: Date,
) {
  return (
    interval.startsAt <= startsAt &&
    (interval.endsAt === null || interval.endsAt >= endsAt)
  );
}

function assignmentCoversDate(
  interval: { startsAt: Date; endsAt: Date | null },
  date: string,
  timezone: string,
): boolean {
  const startsOn = formatInTimeZone(interval.startsAt, timezone, "yyyy-MM-dd");
  const endsOn = interval.endsAt
    ? formatInTimeZone(interval.endsAt, timezone, "yyyy-MM-dd")
    : null;
  return startsOn <= date && (endsOn === null || endsOn >= date);
}

function workerAtLocationWhere(locationId: string) {
  return {
    OR: [
      {
        locationAssignments: {
          some: {
            locationId,
            OR: [{ endsAt: null }, { endsAt: { gt: new Date() } }],
          },
        },
      },
      {
        transfers: {
          some: {
            destinationLocationId: locationId,
            status: "APPROVED" as const,
            endsAt: { gt: new Date() },
          },
        },
      },
    ],
  };
}

export async function GET(request: NextRequest) {
  const access = await requireLocationPermission(PERMISSIONS.SCHEDULES_MANAGE);
  if (!access.ok) return access.response;
  const parsed = shiftPlannerRangeSchema.safeParse({
    from: request.nextUrl.searchParams.get("from"),
    to: request.nextUrl.searchParams.get("to"),
  });
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Raspon planera nije ispravan.",
        issues: parsed.error.flatten(),
      },
      { status: 400 },
    );
  }
  const from = databaseDate(parsed.data.from);
  const to = databaseDate(parsed.data.to);
  if ((to.getTime() - from.getTime()) / 86_400_000 > 366) {
    return NextResponse.json(
      { error: "Planer može učitati najviše 367 dana odjednom." },
      { status: 400 },
    );
  }

  const [workers, shifts] = await Promise.all([
    prisma.worker.findMany({
      where: {
        businessId: access.context.business.id,
        status: "ACTIVE",
        ...workerAtLocationWhere(access.location.id),
      },
      select: {
        id: true,
        color: true,
        user: { select: { name: true, image: true } },
      },
      orderBy: { user: { name: "asc" } },
    }),
    prisma.workerShift.findMany({
      where: {
        businessId: access.context.business.id,
        locationId: access.location.id,
        AND: [
          { OR: [{ effectiveFrom: null }, { effectiveFrom: { lte: to } }] },
          { OR: [{ effectiveTo: null }, { effectiveTo: { gte: from } }] },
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
  ]);

  return NextResponse.json({ workers, shifts });
}

export async function POST(request: NextRequest) {
  const access = await requireLocationPermission(PERMISSIONS.SCHEDULES_MANAGE);
  if (!access.ok) return access.response;
  const parsed = shiftAssignmentSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Dodjela smjene nije ispravna.",
        issues: parsed.error.flatten(),
      },
      { status: 400 },
    );
  }

  const preset = await prisma.shiftPreset.findFirst({
    where: {
      id: parsed.data.shiftPresetId,
      businessId: access.context.business.id,
      locationId: access.location.id,
      isActive: true,
    },
  });
  if (!preset) {
    return NextResponse.json(
      { error: "Odabrani predložak smjene nije dostupan." },
      { status: 404 },
    );
  }
  const workers = await prisma.worker.findMany({
    where: {
      id: { in: parsed.data.workerIds },
      businessId: access.context.business.id,
      status: "ACTIVE",
      ...workerAtLocationWhere(access.location.id),
    },
    select: {
      id: true,
      locationAssignments: {
        where: { locationId: access.location.id },
        select: { startsAt: true, endsAt: true },
      },
      transfers: {
        where: {
          destinationLocationId: access.location.id,
          status: "APPROVED",
        },
        select: { startsAt: true, endsAt: true },
      },
    },
  });
  if (workers.length !== parsed.data.workerIds.length) {
    return NextResponse.json(
      { error: "Jedan ili više djelatnika nisu dostupni na ovoj lokaciji." },
      { status: 400 },
    );
  }

  const pattern: AssignmentPattern = {
    effectiveFrom: parsed.data.effectiveFrom,
    effectiveTo: parsed.data.effectiveTo,
    recurrenceKind: parsed.data.recurrenceKind,
    recurrenceInterval: parsed.data.recurrenceInterval,
    daysOfWeek: parsed.data.daysOfWeek,
  };
  const dates = occurrenceDates(pattern);
  if (dates.length === 0) {
    return NextResponse.json(
      { error: "Odabrani obrazac nema nijednu smjenu u zadanom razdoblju." },
      { status: 400 },
    );
  }
  const firstDate = dates[0]!;
  const workersOutsideEligibility = workers.filter((worker) => {
    if (!pattern.effectiveTo) {
      return !worker.locationAssignments.some(
        (assignment) =>
          assignment.endsAt === null &&
          assignmentCoversDate(assignment, firstDate, access.location.timezone),
      );
    }
    return dates.some((date) => {
      const shiftStart = fromZonedTime(
        `${date}T${preset.startsAt}`,
        access.location.timezone,
      );
      const shiftEnd = fromZonedTime(
        `${date}T${preset.endsAt}`,
        access.location.timezone,
      );
      const regularAssignment = worker.locationAssignments.some((assignment) =>
        assignmentCoversDate(assignment, date, access.location.timezone),
      );
      const approvedTransfer = worker.transfers.some((transfer) =>
        eligibilityCovers(transfer, shiftStart, shiftEnd),
      );
      return !regularAssignment && !approvedTransfer;
    });
  });
  if (workersOutsideEligibility.length) {
    return NextResponse.json(
      {
        error:
          "Jedan ili više djelatnika nisu dodijeljeni ovoj lokaciji za cijelo odabrano razdoblje.",
      },
      { status: 400 },
    );
  }

  const effectiveFrom = databaseDate(parsed.data.effectiveFrom);
  const effectiveTo = parsed.data.effectiveTo
    ? databaseDate(parsed.data.effectiveTo)
    : null;
  const recurrenceAnchor = effectiveFrom;
  const daysOfWeek =
    parsed.data.recurrenceKind === "DAILY"
      ? [weekdayForScheduleDate(parsed.data.effectiveFrom)]
      : parsed.data.daysOfWeek;
  const plannerAppliedAt = new Date();
  const requested = workers.flatMap((worker) =>
    daysOfWeek.map((dayOfWeek) => ({
      businessId: access.context.business.id,
      locationId: access.location.id,
      workerId: worker.id,
      shiftPresetId: preset.id,
      startsAt: preset.startsAt,
      endsAt: preset.endsAt,
      dayOfWeek,
      effectiveFrom,
      effectiveTo,
      recurrenceKind: parsed.data.recurrenceKind,
      recurrenceInterval: parsed.data.recurrenceInterval,
      recurrenceAnchor,
      isPlannerOverride: true,
      createdAt: plannerAppliedAt,
    })),
  );

  const createdCount = await prisma.$transaction(async (transaction) => {
    for (const workerId of [...parsed.data.workerIds].sort((a, b) => a - b)) {
      await transaction.$executeRaw`SELECT pg_advisory_xact_lock(20260825, ${workerId}::integer)`;
    }
    const existing = await transaction.workerShift.findMany({
      where: {
        businessId: access.context.business.id,
        locationId: access.location.id,
        workerId: { in: parsed.data.workerIds },
        shiftPresetId: preset.id,
        recurrenceKind: parsed.data.recurrenceKind,
        recurrenceInterval: parsed.data.recurrenceInterval,
        recurrenceAnchor,
        effectiveFrom,
        effectiveTo,
        isPlannerOverride: true,
        dayOfWeek: { in: daysOfWeek },
      },
      select: {
        id: true,
        workerId: true,
        dayOfWeek: true,
        startsAt: true,
        endsAt: true,
      },
    });
    const existingKeys = new Set(
      existing.map(
        (entry) =>
          `${entry.workerId}:${entry.dayOfWeek}:${entry.startsAt}:${entry.endsAt}`,
      ),
    );
    const newRows = requested.filter(
      (entry) =>
        !existingKeys.has(
          `${entry.workerId}:${entry.dayOfWeek}:${entry.startsAt}:${entry.endsAt}`,
        ),
    );
    if (existing.length) {
      await transaction.workerShift.updateMany({
        where: { id: { in: existing.map((entry) => entry.id) } },
        data: { createdAt: plannerAppliedAt, isPlannerOverride: true },
      });
    }
    if (newRows.length) {
      await transaction.workerShift.createMany({ data: newRows });
    }
    return newRows.length;
  });

  return NextResponse.json(
    {
      createdCount,
      reappliedCount: requested.length - createdCount,
      effectiveFrom: formatScheduleDate(effectiveFrom),
      effectiveTo: effectiveTo ? formatScheduleDate(effectiveTo) : null,
    },
    { status: createdCount ? 201 : 200 },
  );
}
