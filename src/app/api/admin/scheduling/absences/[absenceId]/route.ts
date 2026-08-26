import { NextResponse } from "next/server";
import { PERMISSIONS } from "~/lib/authorization/permissions";
import { requireLocationPermission } from "~/lib/api/authorization";
import { prisma } from "~/lib/prisma";
import { workerScheduleExceptionMutationSchema } from "~/lib/scheduling/contracts";

type RouteContext = { params: Promise<{ absenceId: string }> };

function parseAbsenceId(value: string): number | null {
  const absenceId = Number(value);
  return Number.isInteger(absenceId) && absenceId > 0 ? absenceId : null;
}

function workerAtLocationWhere(locationId: string) {
  return {
    OR: [
      {
        locationAssignments: {
          some: {
            locationId,
            startsAt: { lte: new Date() },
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

export async function PATCH(request: Request, context: RouteContext) {
  const absenceId = parseAbsenceId((await context.params).absenceId);
  if (!absenceId) {
    return NextResponse.json(
      { error: "Neispravan ID odsutnosti." },
      { status: 400 },
    );
  }
  const parsed = workerScheduleExceptionMutationSchema.safeParse(
    await request.json(),
  );
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Podaci o odsutnosti nisu ispravni.",
        issues: parsed.error.flatten(),
      },
      { status: 400 },
    );
  }

  const targetAccess = await requireLocationPermission(
    PERMISSIONS.SCHEDULES_MANAGE,
    parsed.data.locationId,
  );
  if (!targetAccess.ok) return targetAccess.response;

  const existing = await prisma.workerScheduleException.findFirst({
    where: { id: absenceId, businessId: targetAccess.context.business.id },
    select: { id: true, locationId: true },
  });
  if (!existing?.locationId) {
    return NextResponse.json(
      { error: "Odsutnost nije pronađena." },
      { status: 404 },
    );
  }
  const sourceAccess = await requireLocationPermission(
    PERMISSIONS.SCHEDULES_MANAGE,
    existing.locationId,
  );
  if (!sourceAccess.ok) return sourceAccess.response;

  const worker = await prisma.worker.findFirst({
    where: {
      id: parsed.data.workerId,
      businessId: targetAccess.context.business.id,
      status: "ACTIVE",
      ...workerAtLocationWhere(targetAccess.location.id),
    },
    select: { id: true },
  });
  if (!worker) {
    return NextResponse.json(
      { error: "Djelatnik nije dostupan na odabranoj lokaciji." },
      { status: 404 },
    );
  }

  const absence = await prisma.workerScheduleException.update({
    where: { id: absenceId },
    data: {
      locationId: targetAccess.location.id,
      workerId: parsed.data.workerId,
      type: parsed.data.type,
      startsAt: parsed.data.startsAt,
      endsAt: parsed.data.endsAt,
      reason: parsed.data.reason ?? null,
    },
    include: {
      worker: {
        select: {
          color: true,
          user: { select: { id: true, name: true, image: true } },
        },
      },
      location: { select: { id: true, name: true, timezone: true } },
    },
  });

  return NextResponse.json(absence);
}

export async function DELETE(_request: Request, context: RouteContext) {
  const absenceId = parseAbsenceId((await context.params).absenceId);
  if (!absenceId) {
    return NextResponse.json(
      { error: "Neispravan ID odsutnosti." },
      { status: 400 },
    );
  }

  const existing = await prisma.workerScheduleException.findUnique({
    where: { id: absenceId },
    select: { id: true, locationId: true },
  });
  if (!existing?.locationId) {
    return NextResponse.json(
      { error: "Odsutnost nije pronađena." },
      { status: 404 },
    );
  }
  const access = await requireLocationPermission(
    PERMISSIONS.SCHEDULES_MANAGE,
    existing.locationId,
  );
  if (!access.ok) return access.response;

  const belongsToBusiness = await prisma.workerScheduleException.count({
    where: { id: absenceId, businessId: access.context.business.id },
  });
  if (!belongsToBusiness) {
    return NextResponse.json(
      { error: "Odsutnost nije pronađena." },
      { status: 404 },
    );
  }

  await prisma.workerScheduleException.delete({ where: { id: absenceId } });
  return new NextResponse(null, { status: 204 });
}
