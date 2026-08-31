import { NextResponse } from "next/server";
import {
  planLimitBlock,
  requireLocationPermission,
} from "~/lib/api/authorization";
import { PERMISSIONS } from "~/lib/authorization/permissions";
import { DEFAULT_WORKER_COLOR } from "~/lib/colors";
import { prisma } from "~/lib/prisma";

/**
 * "Dodaj sebe kao djelatnika".
 *
 * An owner who wants to appear on the planner already has a user account, so
 * the create-worker form cannot help them: their address is taken by that very
 * account. This links the signed-in user to the active location through the
 * normal Worker + WorkerLocationAssignment pair instead of trying to open a
 * second account for the same person.
 */
export async function POST(): Promise<NextResponse> {
  const access = await requireLocationPermission(PERMISSIONS.WORKERS_MANAGE);
  if (!access.ok) return access.response;

  const businessId = access.context.business.id;
  const locationId = access.location.id;
  const userId = access.context.actor.userId;

  const existing = await prisma.worker.findUnique({
    where: { userId },
    select: { id: true, businessId: true, status: true },
  });
  if (existing && existing.businessId !== businessId) {
    return NextResponse.json(
      {
        error:
          "Vaš korisnički račun već je djelatnik u drugom poslovanju te ga nije moguće dodati ovdje.",
      },
      { status: 409 },
    );
  }
  if (!existing) {
    const limited = await planLimitBlock(businessId, "workers");
    if (limited) return limited;
  }

  const now = new Date();
  const worker = await prisma.$transaction(async (transaction) => {
    const profile = existing
      ? await transaction.worker.update({
          where: { id: existing.id },
          data: { status: "ACTIVE", archivedAt: null },
          select: { id: true },
        })
      : await transaction.worker.create({
          data: { userId, businessId, color: DEFAULT_WORKER_COLOR },
          select: { id: true },
        });

    await transaction.$executeRaw`SELECT pg_advisory_xact_lock(20260825, ${profile.id}::integer)`;

    const currentAssignments =
      await transaction.workerLocationAssignment.findMany({
        where: {
          businessId,
          workerId: profile.id,
          startsAt: { lte: now },
          OR: [{ endsAt: null }, { endsAt: { gt: now } }],
        },
        select: { locationId: true, kind: true },
      });
    const alreadyHere = currentAssignments.some(
      (assignment) => assignment.locationId === locationId,
    );
    if (!alreadyHere) {
      await transaction.workerLocationAssignment.create({
        data: {
          businessId,
          workerId: profile.id,
          locationId,
          // The first location someone works at is their home location; any
          // further one is a regular assignment, exactly as the assignments
          // endpoint treats them.
          kind: currentAssignments.some((entry) => entry.kind === "HOME")
            ? "REGULAR"
            : "HOME",
          startsAt: now,
          createdByMembershipId: access.context.actor.membershipId,
        },
      });
    }
    return { id: profile.id, alreadyAssigned: alreadyHere };
  });

  return NextResponse.json(
    {
      workerId: worker.id,
      message: worker.alreadyAssigned
        ? "Već ste djelatnik na ovoj lokaciji."
        : "Dodani ste kao djelatnik na ovoj lokaciji.",
    },
    { status: worker.alreadyAssigned ? 200 : 201 },
  );
}
