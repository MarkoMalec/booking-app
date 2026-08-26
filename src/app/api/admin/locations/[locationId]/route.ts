import { AppointmentStatus } from "@prisma/client";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { PERMISSIONS } from "~/lib/authorization/permissions";
import {
  requireBusinessPermission,
  requireLocationPermission,
} from "~/lib/api/authorization";
import { locationSchema } from "~/lib/organization/contracts";
import { prisma } from "~/lib/prisma";

type RouteContext = { params: Promise<{ locationId: string }> };

export async function PUT(request: NextRequest, route: RouteContext) {
  const locationId = (await route.params).locationId;
  const access = await requireLocationPermission(
    PERMISSIONS.LOCATION_SETTINGS_MANAGE,
    locationId,
  );
  if (!access.ok) return access.response;
  const parsed = locationSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Podaci lokacije nisu ispravni.",
        issues: parsed.error.flatten(),
      },
      { status: 400 },
    );
  }
  const saved = await prisma.location.update({
    where: {
      id_businessId: { id: locationId, businessId: access.context.business.id },
    },
    data: {
      ...parsed.data,
      addressLine1: parsed.data.addressLine1.length
        ? parsed.data.addressLine1
        : null,
      addressLine2: parsed.data.addressLine2.length
        ? parsed.data.addressLine2
        : null,
      postalCode: parsed.data.postalCode.length ? parsed.data.postalCode : null,
      city: parsed.data.city.length ? parsed.data.city : null,
      contactEmail: parsed.data.contactEmail?.length
        ? parsed.data.contactEmail
        : null,
      contactPhone: parsed.data.contactPhone.length
        ? parsed.data.contactPhone
        : null,
    },
  });
  return NextResponse.json(saved);
}

export async function DELETE(_request: NextRequest, route: RouteContext) {
  const access = await requireBusinessPermission(PERMISSIONS.LOCATIONS_CREATE);
  if (!access.ok) return access.response;
  const locationId = (await route.params).locationId;
  const location = await prisma.location.findFirst({
    where: { id: locationId, businessId: access.context.business.id },
    select: { id: true, status: true },
  });
  if (!location) {
    return NextResponse.json(
      { error: "Lokacija nije pronađena." },
      { status: 404 },
    );
  }
  const activeCount = await prisma.location.count({
    where: { businessId: access.context.business.id, status: "ACTIVE" },
  });
  if (location.status === "ACTIVE" && activeCount <= 1) {
    return NextResponse.json(
      { error: "Poslovanje mora imati barem jednu aktivnu lokaciju." },
      { status: 409 },
    );
  }
  const now = new Date();
  const [futureAppointments, activeAssignments, activeTransfers] =
    await Promise.all([
      prisma.appointment.count({
        where: {
          businessId: access.context.business.id,
          locationId,
          startTime: { gte: now },
          status: {
            in: [
              AppointmentStatus.PENDING,
              AppointmentStatus.CONFIRMED,
              AppointmentStatus.CHECKED_IN,
              AppointmentStatus.IN_PROGRESS,
            ],
          },
        },
      }),
      prisma.workerLocationAssignment.count({
        where: {
          businessId: access.context.business.id,
          locationId,
          startsAt: { lte: now },
          OR: [{ endsAt: null }, { endsAt: { gt: now } }],
        },
      }),
      prisma.workerTransfer.count({
        where: {
          businessId: access.context.business.id,
          status: { in: ["PENDING_APPROVAL", "APPROVED"] },
          endsAt: { gt: now },
          OR: [
            { sourceLocationId: locationId },
            { destinationLocationId: locationId },
          ],
        },
      }),
    ]);
  if (futureAppointments || activeAssignments || activeTransfers) {
    return NextResponse.json(
      {
        error:
          "Prije arhiviranja premjestite djelatnike, riješite transfere i otkažite ili premjestite buduće termine.",
        blockers: {
          futureAppointments,
          activeAssignments,
          activeTransfers,
        },
      },
      { status: 409 },
    );
  }
  const saved = await prisma.location.update({
    where: { id: locationId },
    data: {
      status: "ARCHIVED",
      archivedAt: new Date(),
      publicBookingEnabled: false,
    },
  });
  return NextResponse.json(saved);
}
