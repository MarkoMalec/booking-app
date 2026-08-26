import { AppointmentStatus } from "@prisma/client";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { requireLocationPermission } from "~/lib/api/authorization";
import { PERMISSIONS } from "~/lib/authorization/permissions";
import { prisma } from "~/lib/prisma";

type Context = { params: Promise<{ workerId: string }> };

export async function DELETE(_request: NextRequest, context: Context) {
  const access = await requireLocationPermission(PERMISSIONS.WORKERS_MANAGE);
  if (!access.ok) return access.response;
  const workerId = Number((await context.params).workerId);
  if (!Number.isInteger(workerId) || workerId <= 0) {
    return NextResponse.json({ error: "Invalid worker ID." }, { status: 400 });
  }

  const worker = await prisma.worker.findFirst({
    where: {
      id: workerId,
      businessId: access.context.business.id,
      status: "ACTIVE",
      locationAssignments: { some: { locationId: access.location.id } },
    },
    select: {
      id: true,
      user: {
        select: {
          memberships: {
            where: { businessId: access.context.business.id, status: "ACTIVE" },
            select: {
              id: true,
              businessRole: true,
              locationMemberships: {
                where: { status: "ACTIVE", role: "MANAGER" },
                select: { id: true },
              },
            },
          },
        },
      },
    },
  });
  if (!worker) {
    return NextResponse.json({ error: "Worker not found." }, { status: 404 });
  }
  const targetMembership = worker.user.memberships[0];
  if (
    access.context.actor.businessRole !== "OWNER" &&
    (targetMembership?.businessRole === "OWNER" ||
      (targetMembership?.locationMemberships.length ?? 0) > 0)
  ) {
    return NextResponse.json(
      { error: "Voditelj ne može ukloniti vlasnika ili drugog voditelja." },
      { status: 403 },
    );
  }
  const [futureAppointments, activeTransfers] = await Promise.all([
    prisma.appointment.count({
      where: {
        businessId: access.context.business.id,
        locationId: access.location.id,
        workerId,
        startTime: { gte: new Date() },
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
    prisma.workerTransfer.count({
      where: {
        businessId: access.context.business.id,
        workerId,
        status: { in: ["PENDING_APPROVAL", "APPROVED"] },
        endsAt: { gt: new Date() },
        OR: [
          { sourceLocationId: access.location.id },
          { destinationLocationId: access.location.id },
        ],
      },
    }),
  ]);
  if (futureAppointments) {
    return NextResponse.json(
      {
        error:
          "Reassign or cancel this worker's future appointments before removing them from the location.",
      },
      { status: 409 },
    );
  }
  if (activeTransfers) {
    return NextResponse.json(
      {
        error:
          "Resolve this worker's pending or approved transfers before removing them from the location.",
      },
      { status: 409 },
    );
  }

  const now = new Date();
  const result = await prisma.$transaction(async (transaction) => {
    await transaction.$executeRaw`SELECT pg_advisory_xact_lock(20260825, ${workerId}::integer)`;
    await transaction.workerLocationAssignment.updateMany({
      where: {
        workerId,
        businessId: access.context.business.id,
        locationId: access.location.id,
        OR: [{ endsAt: null }, { endsAt: { gt: now } }],
      },
      data: { endsAt: now },
    });
    if (targetMembership) {
      await transaction.permissionOverride.deleteMany({
        where: {
          businessId: access.context.business.id,
          locationId: access.location.id,
          granteeMembershipId: targetMembership.id,
        },
      });
    }
    await Promise.all([
      transaction.workerShift.deleteMany({
        where: { workerId, locationId: access.location.id },
      }),
      transaction.workerBreak.deleteMany({
        where: { workerId, locationId: access.location.id },
      }),
    ]);
    const remainingAssignments =
      await transaction.workerLocationAssignment.count({
        where: {
          workerId,
          OR: [{ endsAt: null }, { endsAt: { gt: now } }],
        },
      });
    if (!remainingAssignments) {
      await transaction.worker.update({
        where: { id: workerId },
        data: { status: "ARCHIVED", archivedAt: now },
      });
    }
    return { archived: remainingAssignments === 0 };
  });

  return NextResponse.json({ success: true, ...result });
}
