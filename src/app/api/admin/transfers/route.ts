import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { hasPermission } from "~/lib/authorization/check";
import { PERMISSIONS } from "~/lib/authorization/permissions";
import { subscriptionWriteBlock } from "~/lib/api/authorization";
import { getDashboardApiContext } from "~/lib/location/context";
import { workerTransferCreateSchema } from "~/lib/organization/contracts";
import { prisma } from "~/lib/prisma";

class TransferCreateConflictError extends Error {
  constructor(readonly code: "HOME_REQUIRED" | "OVERLAPPING_TRANSFER") {
    super(code);
  }
}

export async function GET() {
  const context = await getDashboardApiContext();
  if (!context) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401 },
    );
  }
  const subscriptionBlock = await subscriptionWriteBlock(context);
  if (subscriptionBlock) return subscriptionBlock;
  const candidateLocationIds = context.activeLocation
    ? [context.activeLocation.id]
    : context.locations.map((location) => location.id);
  const locationIds = candidateLocationIds.filter(
    (locationId) =>
      hasPermission(context.actor, PERMISSIONS.TRANSFERS_CREATE, {
        businessId: context.business.id,
        locationId,
      }) ||
      hasPermission(context.actor, PERMISSIONS.TRANSFERS_APPROVE, {
        businessId: context.business.id,
        locationId,
      }),
  );
  if (!locationIds.length) {
    return NextResponse.json(
      { error: "Nemate pravo pregledavati transfere u ovom kontekstu." },
      { status: 403 },
    );
  }
  const transfers = await prisma.workerTransfer.findMany({
    where: {
      businessId: context.business.id,
      OR: [
        { sourceLocationId: { in: locationIds } },
        { destinationLocationId: { in: locationIds } },
      ],
    },
    orderBy: [{ status: "asc" }, { startsAt: "desc" }],
    include: {
      sourceLocation: { select: { id: true, name: true } },
      destinationLocation: { select: { id: true, name: true } },
      worker: { select: { id: true, user: { select: { name: true } } } },
      requestedBy: { select: { user: { select: { name: true } } } },
      decidedBy: { select: { user: { select: { name: true } } } },
    },
  });
  return NextResponse.json({ transfers });
}

export async function POST(request: NextRequest) {
  const context = await getDashboardApiContext();
  if (!context) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401 },
    );
  }
  const subscriptionBlock = await subscriptionWriteBlock(context);
  if (subscriptionBlock) return subscriptionBlock;
  const parsed = workerTransferCreateSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Podaci transfera nisu ispravni.",
        issues: parsed.error.flatten(),
      },
      { status: 400 },
    );
  }
  const managingLocationId =
    parsed.data.requestKind === "OFFER"
      ? parsed.data.sourceLocationId
      : parsed.data.destinationLocationId;
  if (
    !hasPermission(context.actor, PERMISSIONS.TRANSFERS_CREATE, {
      businessId: context.business.id,
      locationId: managingLocationId,
    })
  ) {
    return NextResponse.json(
      { error: "Nemate pravo pokrenuti ovaj transfer." },
      { status: 403 },
    );
  }

  const [source, destination] = await Promise.all([
    prisma.location.findFirst({
      where: {
        id: parsed.data.sourceLocationId,
        businessId: context.business.id,
        status: "ACTIVE",
      },
      select: { id: true },
    }),
    prisma.location.findFirst({
      where: {
        id: parsed.data.destinationLocationId,
        businessId: context.business.id,
        status: "ACTIVE",
      },
      select: { id: true },
    }),
  ]);
  if (!source || !destination) {
    return NextResponse.json(
      { error: "Izvorna ili odredišna lokacija nije dostupna." },
      { status: 404 },
    );
  }
  const transfer = await prisma
    .$transaction(async (transaction) => {
      await transaction.$executeRaw`SELECT pg_advisory_xact_lock(20260825, ${parsed.data.workerId}::integer)`;
      const [homeAssignment, conflictingTransfer] = await Promise.all([
        transaction.workerLocationAssignment.findFirst({
          where: {
            businessId: context.business.id,
            workerId: parsed.data.workerId,
            locationId: parsed.data.sourceLocationId,
            kind: "HOME",
            startsAt: { lte: parsed.data.startsAt },
            OR: [{ endsAt: null }, { endsAt: { gte: parsed.data.endsAt } }],
            worker: { status: "ACTIVE" },
          },
          select: { id: true },
        }),
        transaction.workerTransfer.findFirst({
          where: {
            businessId: context.business.id,
            workerId: parsed.data.workerId,
            status: { in: ["PENDING_APPROVAL", "APPROVED"] },
            startsAt: { lt: parsed.data.endsAt },
            endsAt: { gt: parsed.data.startsAt },
          },
          select: { id: true },
        }),
      ]);
      if (!homeAssignment) {
        throw new TransferCreateConflictError("HOME_REQUIRED");
      }
      if (conflictingTransfer) {
        throw new TransferCreateConflictError("OVERLAPPING_TRANSFER");
      }
      return transaction.workerTransfer.create({
        data: {
          businessId: context.business.id,
          workerId: parsed.data.workerId,
          sourceLocationId: parsed.data.sourceLocationId,
          destinationLocationId: parsed.data.destinationLocationId,
          requestKind: parsed.data.requestKind,
          startsAt: parsed.data.startsAt,
          endsAt: parsed.data.endsAt,
          reason: parsed.data.reason || null,
          requestedByMembershipId: context.actor.membershipId,
        },
      });
    })
    .catch((error: unknown) => {
      if (error instanceof TransferCreateConflictError) return error.code;
      throw error;
    });
  if (transfer === "HOME_REQUIRED") {
    return NextResponse.json(
      {
        error:
          "Djelatnik mora imati matičnu lokaciju koja vrijedi tijekom cijelog transfera.",
      },
      { status: 400 },
    );
  }
  if (transfer === "OVERLAPPING_TRANSFER") {
    return NextResponse.json(
      { error: "Djelatnik već ima transfer ili zahtjev u tom razdoblju." },
      { status: 409 },
    );
  }
  return NextResponse.json(transfer, { status: 201 });
}
