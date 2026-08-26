import { AppointmentStatus } from "@prisma/client";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { PERMISSIONS } from "~/lib/authorization/permissions";
import { requireBusinessPermission } from "~/lib/api/authorization";
import { prisma } from "~/lib/prisma";

type RouteContext = { params: Promise<{ workerId: string }> };
const createSchema = z
  .object({
    locationId: z
      .string()
      .trim()
      .regex(/^[A-Za-z0-9_-]{1,128}$/),
    kind: z.enum(["HOME", "REGULAR"]),
  })
  .strict();
const deleteSchema = z
  .object({
    assignmentId: z
      .string()
      .trim()
      .regex(/^[A-Za-z0-9_-]{1,128}$/),
  })
  .strict();
const blockingStatuses = [
  AppointmentStatus.PENDING,
  AppointmentStatus.CONFIRMED,
  AppointmentStatus.CHECKED_IN,
  AppointmentStatus.IN_PROGRESS,
];

function parseWorkerId(value: string) {
  const workerId = Number(value);
  return Number.isInteger(workerId) && workerId > 0 ? workerId : null;
}

export async function POST(request: NextRequest, route: RouteContext) {
  const access = await requireBusinessPermission(
    PERMISSIONS.BUSINESS_MEMBERS_MANAGE,
  );
  if (!access.ok) return access.response;
  const workerId = parseWorkerId((await route.params).workerId);
  const parsed = createSchema.safeParse(await request.json());
  if (!workerId || !parsed.success) {
    return NextResponse.json(
      { error: "Dodjela lokacije nije ispravna." },
      { status: 400 },
    );
  }
  const [worker, location] = await Promise.all([
    prisma.worker.findFirst({
      where: { id: workerId, businessId: access.context.business.id },
      select: {
        id: true,
        user: {
          select: {
            memberships: {
              where: {
                businessId: access.context.business.id,
                status: "ACTIVE",
              },
              take: 1,
              select: { id: true },
            },
          },
        },
      },
    }),
    prisma.location.findFirst({
      where: {
        id: parsed.data.locationId,
        businessId: access.context.business.id,
        status: "ACTIVE",
      },
      select: { id: true },
    }),
  ]);
  if (!worker || !location) {
    return NextResponse.json(
      { error: "Djelatnik ili lokacija nisu pronađeni." },
      { status: 404 },
    );
  }
  const now = new Date();
  const targetMembershipId = worker?.user.memberships[0]?.id;
  const created = await prisma
    .$transaction(async (transaction) => {
      await transaction.$executeRaw`SELECT pg_advisory_xact_lock(20260825, ${workerId}::integer)`;
      const currentAtDestination =
        await transaction.workerLocationAssignment.findFirst({
          where: {
            businessId: access.context.business.id,
            workerId,
            locationId: location.id,
            startsAt: { lte: now },
            OR: [{ endsAt: null }, { endsAt: { gt: now } }],
          },
        });
      if (currentAtDestination?.kind === parsed.data.kind)
        return currentAtDestination;

      if (parsed.data.kind === "HOME") {
        const currentHome =
          await transaction.workerLocationAssignment.findFirst({
            where: {
              businessId: access.context.business.id,
              workerId,
              kind: "HOME",
              startsAt: { lte: now },
              OR: [{ endsAt: null }, { endsAt: { gt: now } }],
            },
          });
        if (currentHome && currentHome.locationId !== location.id) {
          const [futureAtOldHome, activeHomeTransfers] = await Promise.all([
            transaction.appointment.count({
              where: {
                businessId: access.context.business.id,
                workerId,
                locationId: currentHome.locationId,
                startTime: { gte: now },
                status: { in: blockingStatuses },
              },
            }),
            transaction.workerTransfer.count({
              where: {
                businessId: access.context.business.id,
                workerId,
                sourceLocationId: currentHome.locationId,
                status: { in: ["PENDING_APPROVAL", "APPROVED"] },
                endsAt: { gt: now },
              },
            }),
          ]);
          if (futureAtOldHome) throw new Error("FUTURE_HOME_APPOINTMENTS");
          if (activeHomeTransfers) throw new Error("ACTIVE_HOME_TRANSFERS");
        }
        await transaction.workerLocationAssignment.updateMany({
          where: {
            businessId: access.context.business.id,
            workerId,
            kind: "HOME",
            OR: [{ endsAt: null }, { endsAt: { gt: now } }],
          },
          data: { endsAt: now },
        });
        if (currentHome && currentHome.locationId !== location.id) {
          const remainingAtOldHome =
            await transaction.workerLocationAssignment.count({
              where: {
                businessId: access.context.business.id,
                workerId,
                locationId: currentHome.locationId,
                startsAt: { lte: now },
                OR: [{ endsAt: null }, { endsAt: { gt: now } }],
              },
            });
          if (!remainingAtOldHome && targetMembershipId) {
            await transaction.permissionOverride.deleteMany({
              where: {
                businessId: access.context.business.id,
                locationId: currentHome.locationId,
                granteeMembershipId: targetMembershipId,
              },
            });
          }
        }
      }
      if (currentAtDestination) {
        await transaction.workerLocationAssignment.update({
          where: { id: currentAtDestination.id },
          data: { endsAt: now },
        });
      }
      const assignment = await transaction.workerLocationAssignment.create({
        data: {
          businessId: access.context.business.id,
          workerId,
          locationId: location.id,
          kind: parsed.data.kind,
          startsAt: now,
          createdByMembershipId: access.context.actor.membershipId,
        },
      });
      await transaction.worker.update({
        where: { id: workerId },
        data: { status: "ACTIVE", archivedAt: null },
      });
      return assignment;
    })
    .catch((error: unknown) => {
      if (
        error instanceof Error &&
        (error.message === "FUTURE_HOME_APPOINTMENTS" ||
          error.message === "ACTIVE_HOME_TRANSFERS")
      ) {
        return error.message;
      }
      throw error;
    });
  if (created === "FUTURE_HOME_APPOINTMENTS") {
    return NextResponse.json(
      {
        error:
          "Djelatnik ima buduće termine na trenutnoj matičnoj lokaciji. Prvo ih premjestite ili otkažite.",
      },
      { status: 409 },
    );
  }
  if (created === "ACTIVE_HOME_TRANSFERS") {
    return NextResponse.json(
      {
        error:
          "Djelatnik ima aktivan ili neriješen transfer s trenutne matične lokacije. Prvo ga riješite.",
      },
      { status: 409 },
    );
  }
  return NextResponse.json(created, { status: 201 });
}

export async function DELETE(request: NextRequest, route: RouteContext) {
  const access = await requireBusinessPermission(
    PERMISSIONS.BUSINESS_MEMBERS_MANAGE,
  );
  if (!access.ok) return access.response;
  const workerId = parseWorkerId((await route.params).workerId);
  const parsed = deleteSchema.safeParse(await request.json());
  if (!workerId || !parsed.success) {
    return NextResponse.json(
      { error: "Dodjela lokacije nije ispravna." },
      { status: 400 },
    );
  }
  const assignment = await prisma.workerLocationAssignment.findFirst({
    where: {
      id: parsed.data.assignmentId,
      workerId,
      businessId: access.context.business.id,
      OR: [{ endsAt: null }, { endsAt: { gt: new Date() } }],
    },
  });
  if (!assignment) {
    return NextResponse.json(
      { error: "Dodjela nije pronađena." },
      { status: 404 },
    );
  }
  if (assignment.kind === "HOME") {
    return NextResponse.json(
      {
        error:
          "Prvo postavite drugu matičnu lokaciju, zatim uklonite ovu dodjelu.",
      },
      { status: 409 },
    );
  }
  const futureAppointments = await prisma.appointment.count({
    where: {
      businessId: access.context.business.id,
      workerId,
      locationId: assignment.locationId,
      startTime: { gte: new Date() },
      status: { in: blockingStatuses },
    },
  });
  if (futureAppointments) {
    return NextResponse.json(
      {
        error:
          "Djelatnik ima buduće termine na ovoj lokaciji. Prvo ih premjestite ili otkažite.",
      },
      { status: 409 },
    );
  }
  await prisma.$transaction(async (transaction) => {
    const now = new Date();
    await transaction.$executeRaw`SELECT pg_advisory_xact_lock(20260825, ${workerId}::integer)`;
    await transaction.workerLocationAssignment.update({
      where: { id: assignment.id },
      data: { endsAt: now },
    });
    const remainingAtLocation =
      await transaction.workerLocationAssignment.count({
        where: {
          businessId: access.context.business.id,
          workerId,
          locationId: assignment.locationId,
          startsAt: { lte: now },
          OR: [{ endsAt: null }, { endsAt: { gt: now } }],
        },
      });
    if (!remainingAtLocation) {
      const membership = await transaction.businessMembership.findFirst({
        where: {
          businessId: access.context.business.id,
          user: { workerProfile: { id: workerId } },
        },
        select: { id: true },
      });
      if (membership) {
        await transaction.permissionOverride.deleteMany({
          where: {
            businessId: access.context.business.id,
            locationId: assignment.locationId,
            granteeMembershipId: membership.id,
          },
        });
      }
    }
  });
  return NextResponse.json({ success: true });
}
