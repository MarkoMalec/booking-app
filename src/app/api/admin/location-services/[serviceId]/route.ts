import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { PERMISSIONS } from "~/lib/authorization/permissions";
import { hasPermission } from "~/lib/authorization/check";
import { permissionDeniedResponse } from "~/lib/api/authorization";
import { requireLocationPermission } from "~/lib/api/authorization";
import { prisma } from "~/lib/prisma";

type RouteContext = { params: Promise<{ serviceId: string }> };
const schema = z
  .object({
    enabled: z.boolean(),
    priceOverride: z.number().min(0).max(1_000_000).nullable(),
    durationOverride: z.number().int().min(5).max(1440).nullable(),
    slotIntervalMinutes: z.number().int().min(5).max(120).nullable().optional(),
  })
  .strict();

export async function PUT(request: NextRequest, route: RouteContext) {
  const access = await requireLocationPermission(PERMISSIONS.SERVICES_MANAGE);
  if (!access.ok) return access.response;
  const serviceId = Number((await route.params).serviceId);
  const parsed = schema.safeParse(await request.json());
  if (!Number.isInteger(serviceId) || serviceId <= 0 || !parsed.success) {
    return NextResponse.json(
      { error: "Postavke usluge nisu ispravne." },
      { status: 400 },
    );
  }
  if (
    parsed.data.slotIntervalMinutes !== undefined &&
    !hasPermission(access.context.actor, PERMISSIONS.BOOKING_INTERVALS_MANAGE, {
      businessId: access.context.business.id,
      locationId: access.location.id,
    })
  ) {
    return permissionDeniedResponse();
  }
  const serviceExists = await prisma.service.count({
    where: {
      id: serviceId,
      businessId: access.context.business.id,
      archivedAt: null,
    },
  });
  if (!serviceExists) {
    return NextResponse.json(
      { error: "Usluga nije pronađena." },
      { status: 404 },
    );
  }
  const saved = await prisma.$transaction(async (transaction) => {
    const workers = await transaction.worker.findMany({
      where: {
        businessId: access.context.business.id,
        services: { some: { serviceId } },
        OR: [
          {
            locationAssignments: {
              some: { locationId: access.location.id },
            },
          },
          {
            transfers: {
              some: {
                destinationLocationId: access.location.id,
                status: "APPROVED",
                endsAt: { gt: new Date() },
              },
            },
          },
        ],
      },
      select: { id: true },
      orderBy: { id: "asc" },
    });
    for (const worker of workers) {
      await transaction.$executeRaw`SELECT pg_advisory_xact_lock(20260825, ${worker.id}::integer)`;
    }
    return transaction.locationService.upsert({
      where: {
        locationId_serviceId: { locationId: access.location.id, serviceId },
      },
      create: {
        businessId: access.context.business.id,
        locationId: access.location.id,
        serviceId,
        ...parsed.data,
      },
      update: parsed.data,
    });
  });
  return NextResponse.json(saved);
}
