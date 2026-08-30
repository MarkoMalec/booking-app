import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { hasPermission } from "~/lib/authorization/check";
import { PERMISSIONS } from "~/lib/authorization/permissions";
import { subscriptionWriteBlock } from "~/lib/api/authorization";
import { getDashboardApiContext } from "~/lib/location/context";
import { workerTransferDecisionSchema } from "~/lib/organization/contracts";
import { prisma } from "~/lib/prisma";

class TransferDecisionConflictError extends Error {
  constructor(readonly code: "STATE_CHANGED" | "TRANSFER" | "APPOINTMENT") {
    super(code);
  }
}

type RouteContext = { params: Promise<{ transferId: string }> };

export async function PATCH(request: NextRequest, route: RouteContext) {
  const context = await getDashboardApiContext();
  if (!context) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401 },
    );
  }
  const subscriptionBlock = await subscriptionWriteBlock(context);
  if (subscriptionBlock) return subscriptionBlock;
  const parsed = workerTransferDecisionSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Odluka nije ispravna." },
      { status: 400 },
    );
  }
  const transfer = await prisma.workerTransfer.findFirst({
    where: {
      id: (await route.params).transferId,
      businessId: context.business.id,
    },
  });
  if (!transfer) {
    return NextResponse.json(
      { error: "Transfer nije pronađen." },
      { status: 404 },
    );
  }

  const isOwner = context.actor.businessRole === "OWNER";
  const approvalLocationId =
    transfer.requestKind === "OFFER"
      ? transfer.destinationLocationId
      : transfer.sourceLocationId;
  const canApprove = hasPermission(
    context.actor,
    PERMISSIONS.TRANSFERS_APPROVE,
    {
      businessId: context.business.id,
      locationId: approvalLocationId,
    },
  );
  const canManageEitherSide =
    hasPermission(context.actor, PERMISSIONS.TRANSFERS_CREATE, {
      businessId: context.business.id,
      locationId: transfer.sourceLocationId,
    }) ||
    hasPermission(context.actor, PERMISSIONS.TRANSFERS_CREATE, {
      businessId: context.business.id,
      locationId: transfer.destinationLocationId,
    });

  if (parsed.data.action === "APPROVE" || parsed.data.action === "REJECT") {
    if (transfer.status !== "PENDING_APPROVAL" || (!isOwner && !canApprove)) {
      return NextResponse.json(
        { error: "Nemate pravo odlučiti o ovom zahtjevu." },
        { status: 403 },
      );
    }
  } else if (parsed.data.action === "CANCEL") {
    if (
      transfer.status !== "PENDING_APPROVAL" ||
      (!isOwner &&
        transfer.requestedByMembershipId !== context.actor.membershipId)
    ) {
      return NextResponse.json(
        { error: "Zahtjev se ne može otkazati." },
        { status: 403 },
      );
    }
  } else if (
    transfer.status !== "APPROVED" ||
    (!isOwner && !canManageEitherSide)
  ) {
    return NextResponse.json(
      { error: "Transfer se ne može opozvati." },
      { status: 403 },
    );
  }

  const nextStatus = {
    APPROVE: "APPROVED",
    REJECT: "REJECTED",
    CANCEL: "CANCELLED",
    REVOKE: "REVOKED",
  } as const;
  const expectedStatus =
    parsed.data.action === "REVOKE" ? "APPROVED" : "PENDING_APPROVAL";
  const saved = await prisma
    .$transaction(async (transaction) => {
      await transaction.$executeRaw`SELECT pg_advisory_xact_lock(20260825, ${transfer.workerId}::integer)`;
      const current = await transaction.workerTransfer.findFirst({
        where: { id: transfer.id, businessId: context.business.id },
      });
      if (!current || current.status !== expectedStatus) {
        throw new TransferDecisionConflictError("STATE_CHANGED");
      }
      if (parsed.data.action === "APPROVE") {
        const [conflictingTransfer, conflictingAppointment] = await Promise.all(
          [
            transaction.workerTransfer.findFirst({
              where: {
                id: { not: current.id },
                businessId: context.business.id,
                workerId: current.workerId,
                status: "APPROVED",
                startsAt: { lt: current.endsAt },
                endsAt: { gt: current.startsAt },
              },
              select: { id: true },
            }),
            transaction.appointment.findFirst({
              where: {
                businessId: context.business.id,
                workerId: current.workerId,
                locationId: { not: current.destinationLocationId },
                status: {
                  in: ["PENDING", "CONFIRMED", "CHECKED_IN", "IN_PROGRESS"],
                },
                startTime: { lt: current.endsAt },
                endTime: { gt: current.startsAt },
              },
              select: { id: true },
            }),
          ],
        );
        if (conflictingAppointment) {
          throw new TransferDecisionConflictError("APPOINTMENT");
        }
        if (conflictingTransfer) {
          throw new TransferDecisionConflictError("TRANSFER");
        }
      }
      return transaction.workerTransfer.update({
        where: { id: current.id },
        data: {
          status: nextStatus[parsed.data.action],
          decisionNote: parsed.data.note || null,
          decidedAt: new Date(),
          decidedByMembershipId: context.actor.membershipId,
          ...(isOwner && parsed.data.action === "APPROVE"
            ? {
                ownerOverrideReason:
                  parsed.data.note || "Odobrio vlasnik poslovanja.",
              }
            : {}),
        },
      });
    })
    .catch((error: unknown) => {
      if (error instanceof TransferDecisionConflictError) return error.code;
      throw error;
    });
  if (saved === "STATE_CHANGED") {
    return NextResponse.json(
      { error: "Status transfera je u međuvremenu promijenjen." },
      { status: 409 },
    );
  }
  if (saved === "APPOINTMENT" || saved === "TRANSFER") {
    return NextResponse.json(
      {
        error:
          saved === "APPOINTMENT"
            ? "Djelatnik ima termine na drugoj lokaciji u tom razdoblju. Prvo ih premjestite ili otkažite."
            : "Djelatnik već ima odobren transfer u tom razdoblju.",
      },
      { status: 409 },
    );
  }
  return NextResponse.json(saved);
}
