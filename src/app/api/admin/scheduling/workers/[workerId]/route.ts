import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { prisma } from "~/lib/prisma";
import { workerScheduleSchema } from "~/lib/scheduling/contracts";
import { requireLocationPermission } from "~/lib/api/authorization";
import { PERMISSIONS } from "~/lib/authorization/permissions";

type RouteContext = { params: Promise<{ workerId: string }> };

function parseWorkerId(value: string): number | null {
  const workerId = Number(value);
  return Number.isInteger(workerId) && workerId > 0 ? workerId : null;
}

function workerAtLocationWhere(locationId: string) {
  return {
    OR: [
      { locationAssignments: { some: { locationId } } },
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

export async function GET(_request: NextRequest, context: RouteContext) {
  const access = await requireLocationPermission(PERMISSIONS.SCHEDULES_VIEW);
  if (!access.ok) return access.response;
  const workerId = parseWorkerId((await context.params).workerId);
  if (!workerId)
    return NextResponse.json({ error: "Invalid worker ID." }, { status: 400 });

  const worker = await prisma.worker.findFirst({
    where: {
      id: workerId,
      businessId: access.context.business.id,
      ...workerAtLocationWhere(access.location.id),
    },
    select: {
      id: true,
      user: { select: { name: true } },
      shifts: {
        where: { locationId: access.location.id },
        orderBy: [{ dayOfWeek: "asc" }, { startsAt: "asc" }],
      },
      breaks: {
        where: { locationId: access.location.id },
        orderBy: [{ dayOfWeek: "asc" }, { startsAt: "asc" }],
      },
      scheduleExceptions: {
        where: { locationId: access.location.id },
        orderBy: { startsAt: "asc" },
      },
    },
  });
  if (!worker)
    return NextResponse.json({ error: "Employee not found." }, { status: 404 });
  return NextResponse.json(worker);
}

export async function PUT(request: NextRequest, context: RouteContext) {
  const access = await requireLocationPermission(
    PERMISSIONS.SCHEDULES_MANAGE,
    request.nextUrl.searchParams.get("locationId"),
  );
  if (!access.ok) return access.response;
  const workerId = parseWorkerId((await context.params).workerId);
  if (!workerId)
    return NextResponse.json({ error: "Invalid worker ID." }, { status: 400 });

  const parsed = workerScheduleSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid employee schedule.", issues: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const exists = await prisma.worker.count({
    where: {
      id: workerId,
      businessId: access.context.business.id,
      ...workerAtLocationWhere(access.location.id),
    },
  });
  if (!exists)
    return NextResponse.json({ error: "Employee not found." }, { status: 404 });

  const requestedPresetIds = [
    ...new Set(
      (parsed.data.shifts ?? []).flatMap((entry) =>
        entry.shiftPresetId ? [entry.shiftPresetId] : [],
      ),
    ),
  ];
  if (requestedPresetIds.length) {
    const validPresetCount = await prisma.shiftPreset.count({
      where: {
        id: { in: requestedPresetIds },
        businessId: access.context.business.id,
        locationId: access.location.id,
      },
    });
    if (validPresetCount !== requestedPresetIds.length) {
      return NextResponse.json(
        { error: "One or more shift presets do not belong to this location." },
        { status: 400 },
      );
    }
  }

  const saved = await prisma.$transaction(async (transaction) => {
    await transaction.$executeRaw`SELECT pg_advisory_xact_lock(20260825, ${workerId}::integer)`;
    await Promise.all([
      ...(parsed.data.shifts
        ? [
            transaction.workerShift.deleteMany({
              where: { workerId, locationId: access.location.id },
            }),
          ]
        : []),
      transaction.workerBreak.deleteMany({
        where: {
          workerId,
          locationId: access.location.id,
          workerShiftId: null,
        },
      }),
      transaction.workerScheduleException.deleteMany({
        where: { workerId, locationId: access.location.id },
      }),
    ]);

    if (parsed.data.shifts?.length) {
      await transaction.workerShift.createMany({
        data: parsed.data.shifts.map((entry) => ({
          workerId,
          businessId: access.context.business.id,
          locationId: access.location.id,
          ...entry,
          effectiveFrom: entry.effectiveFrom
            ? new Date(`${entry.effectiveFrom}T00:00:00.000Z`)
            : null,
          effectiveTo: entry.effectiveTo
            ? new Date(`${entry.effectiveTo}T00:00:00.000Z`)
            : null,
          recurrenceAnchor: entry.recurrenceAnchor
            ? new Date(`${entry.recurrenceAnchor}T00:00:00.000Z`)
            : null,
        })),
      });
    }
    if (parsed.data.breaks.length) {
      await transaction.workerBreak.createMany({
        data: parsed.data.breaks.map((entry) => ({
          workerId,
          businessId: access.context.business.id,
          locationId: access.location.id,
          ...entry,
        })),
      });
    }
    if (parsed.data.exceptions.length) {
      await transaction.workerScheduleException.createMany({
        data: parsed.data.exceptions.map((entry) => ({
          workerId,
          businessId: access.context.business.id,
          locationId: access.location.id,
          ...entry,
        })),
      });
    }

    return transaction.worker.findUniqueOrThrow({
      where: { id: workerId },
      select: {
        id: true,
        user: { select: { name: true } },
        shifts: {
          where: { locationId: access.location.id },
          orderBy: [{ dayOfWeek: "asc" }, { startsAt: "asc" }],
        },
        breaks: {
          where: { locationId: access.location.id },
          orderBy: [{ dayOfWeek: "asc" }, { startsAt: "asc" }],
        },
        scheduleExceptions: {
          where: { locationId: access.location.id },
          orderBy: { startsAt: "asc" },
        },
      },
    });
  });

  return NextResponse.json(saved);
}
