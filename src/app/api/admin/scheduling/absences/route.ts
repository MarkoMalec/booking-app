import { NextResponse } from "next/server";
import { PERMISSIONS } from "~/lib/authorization/permissions";
import { requireLocationPermission } from "~/lib/api/authorization";
import { prisma } from "~/lib/prisma";
import { workerScheduleExceptionMutationSchema } from "~/lib/scheduling/contracts";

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

export async function POST(request: Request) {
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

  const access = await requireLocationPermission(
    PERMISSIONS.SCHEDULES_MANAGE,
    parsed.data.locationId,
  );
  if (!access.ok) return access.response;

  const worker = await prisma.worker.findFirst({
    where: {
      id: parsed.data.workerId,
      businessId: access.context.business.id,
      status: "ACTIVE",
      ...workerAtLocationWhere(access.location.id),
    },
    select: { id: true },
  });
  if (!worker) {
    return NextResponse.json(
      { error: "Djelatnik nije dostupan na odabranoj lokaciji." },
      { status: 404 },
    );
  }

  const absence = await prisma.workerScheduleException.create({
    data: {
      businessId: access.context.business.id,
      locationId: access.location.id,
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

  return NextResponse.json(absence, { status: 201 });
}
