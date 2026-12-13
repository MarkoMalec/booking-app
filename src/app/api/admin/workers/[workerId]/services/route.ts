import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { prisma } from "~/lib/prisma";
import { workerServicesSchema } from "~/lib/scheduling/contracts";
import {
  permissionDeniedResponse,
  requireLocationPermission,
} from "~/lib/api/authorization";
import { hasPermission } from "~/lib/authorization/check";
import { PERMISSIONS } from "~/lib/authorization/permissions";

type Context = { params: Promise<{ workerId: string }> };

export async function PUT(request: NextRequest, context: Context) {
  const access = await requireLocationPermission(
    PERMISSIONS.WORKERS_MANAGE,
    request.nextUrl.searchParams.get("locationId"),
  );
  if (!access.ok) return access.response;
  const workerId = Number((await context.params).workerId);
  if (!Number.isInteger(workerId) || workerId <= 0)
    return NextResponse.json(
      { error: "Neispravan ID djelatnika." },
      { status: 400 },
    );

  const parsed = workerServicesSchema.safeParse(await request.json());
  if (!parsed.success)
    return NextResponse.json(
      {
        error: "Postavke usluga nisu ispravne.",
        issues: parsed.error.flatten(),
      },
      { status: 400 },
    );
  if (
    parsed.data.services.some(
      (entry) => entry.slotIntervalMinutes !== undefined,
    ) &&
    !hasPermission(access.context.actor, PERMISSIONS.BOOKING_INTERVALS_MANAGE, {
      businessId: access.context.business.id,
      locationId: access.location.id,
    })
  ) {
    return permissionDeniedResponse();
  }

  const serviceIds = parsed.data.services.map((entry) => entry.serviceId);
  const [workerExists, existingServices] = await Promise.all([
    prisma.worker.count({
      where: {
        id: workerId,
        businessId: access.context.business.id,
        OR: [
          {
            locationAssignments: { some: { locationId: access.location.id } },
          },
          {
            transfers: {
              some: {
                destinationLocationId: access.location.id,
                status: "APPROVED",
                startsAt: { lte: new Date() },
                endsAt: { gt: new Date() },
              },
            },
          },
        ],
      },
    }),
    prisma.service.findMany({
      where: {
        id: { in: serviceIds },
        businessId: access.context.business.id,
        archivedAt: null,
        locations: { some: { locationId: access.location.id, enabled: true } },
      },
      select: { id: true },
    }),
  ]);
  if (!workerExists)
    return NextResponse.json(
      { error: "Djelatnik nije pronađen." },
      { status: 404 },
    );
  if (existingServices.length !== new Set(serviceIds).size)
    return NextResponse.json(
      { error: "Jedna ili više usluga ne postoje." },
      { status: 400 },
    );

  const enabled = parsed.data.services.filter((entry) => entry.enabled);
  const saved = await prisma.$transaction(async (transaction) => {
    await transaction.$executeRaw`SELECT pg_advisory_xact_lock(20260825, ${workerId}::integer)`;
    await transaction.workerService.deleteMany({
      where: {
        workerId,
        serviceId: { notIn: enabled.map((entry) => entry.serviceId) },
      },
    });
    for (const entry of enabled) {
      await transaction.workerService.upsert({
        where: { workerId_serviceId: { workerId, serviceId: entry.serviceId } },
        create: {
          workerId,
          serviceId: entry.serviceId,
          customDuration: entry.customDuration,
          customPrice: entry.customPrice,
        },
        update: {
          customDuration: entry.customDuration,
          customPrice: entry.customPrice,
        },
      });
      if (entry.slotIntervalMinutes === null) {
        await transaction.workerLocationServiceSetting.deleteMany({
          where: {
            locationId: access.location.id,
            workerId,
            serviceId: entry.serviceId,
          },
        });
      } else if (entry.slotIntervalMinutes !== undefined) {
        await transaction.workerLocationServiceSetting.upsert({
          where: {
            locationId_workerId_serviceId: {
              locationId: access.location.id,
              workerId,
              serviceId: entry.serviceId,
            },
          },
          create: {
            businessId: access.context.business.id,
            locationId: access.location.id,
            workerId,
            serviceId: entry.serviceId,
            slotIntervalMinutes: entry.slotIntervalMinutes,
          },
          update: { slotIntervalMinutes: entry.slotIntervalMinutes },
        });
      }
    }
    return transaction.workerService.findMany({
      where: { workerId },
      orderBy: { service: { name: "asc" } },
    });
  });
  return NextResponse.json(saved);
}
