import { TransferManager } from "~/components/admin/transfers/TransferManager";
import { hasPermission } from "~/lib/authorization/check";
import { PERMISSIONS } from "~/lib/authorization/permissions";
import { getDashboardPageContext } from "~/lib/location/context";
import { prisma } from "~/lib/prisma";

export default async function TransfersPage() {
  const context = await getDashboardPageContext();
  const location = context.activeLocation;
  if (!location) {
    return (
      <div className="mx-auto w-full max-w-4xl rounded-2xl border border-dashed p-10 text-center">
        <h1 className="text-2xl font-semibold">Odaberite lokaciju</h1>
        <p className="mt-2 text-muted-foreground">
          Transfer se pokreće iz perspektive jedne izvorne ili odredišne
          lokacije.
        </p>
      </div>
    );
  }
  const canCreate = hasPermission(context.actor, PERMISSIONS.TRANSFERS_CREATE, {
    businessId: context.business.id,
    locationId: location.id,
  });
  const canApproveAtLocation = hasPermission(
    context.actor,
    PERMISSIONS.TRANSFERS_APPROVE,
    {
      businessId: context.business.id,
      locationId: location.id,
    },
  );
  if (!canCreate && !canApproveAtLocation) {
    return (
      <div className="mx-auto w-full max-w-4xl rounded-2xl border border-dashed p-10 text-center">
        <h1 className="text-2xl font-semibold">Nemate pristup transferima</h1>
        <p className="mt-2 text-muted-foreground">
          Transfere mogu pregledavati i obrađivati vlasnici i ovlašteni
          voditelji.
        </p>
      </div>
    );
  }
  const [workers, transfers] = await Promise.all([
    prisma.workerLocationAssignment.findMany({
      where: {
        businessId: context.business.id,
        kind: "HOME",
        startsAt: { lte: new Date() },
        OR: [{ endsAt: null }, { endsAt: { gt: new Date() } }],
        worker: { status: "ACTIVE" },
      },
      select: {
        locationId: true,
        worker: { select: { id: true, user: { select: { name: true } } } },
      },
      orderBy: { worker: { user: { name: "asc" } } },
    }),
    prisma.workerTransfer.findMany({
      where: {
        businessId: context.business.id,
        OR: [
          { sourceLocationId: location.id },
          { destinationLocationId: location.id },
        ],
      },
      orderBy: [{ status: "asc" }, { startsAt: "desc" }],
      include: {
        sourceLocation: { select: { id: true, name: true } },
        destinationLocation: { select: { id: true, name: true } },
        worker: { select: { user: { select: { name: true } } } },
        requestedBy: { select: { user: { select: { name: true } } } },
        decidedBy: { select: { user: { select: { name: true } } } },
      },
    }),
  ]);
  const isOwner = context.actor.businessRole === "OWNER";

  return (
    <div className="mx-auto w-full max-w-6xl pb-12">
      <TransferManager
        activeLocation={location}
        locations={context.locations.map(({ id, name }) => ({ id, name }))}
        workers={workers.map((assignment) => ({
          id: assignment.worker.id,
          name:
            assignment.worker.user.name ?? `Djelatnik ${assignment.worker.id}`,
          homeLocationId: assignment.locationId,
        }))}
        canCreate={canCreate}
        canChooseAnyLocation={isOwner}
        transfers={transfers.map((transfer) => {
          const approvalLocationId =
            transfer.requestKind === "OFFER"
              ? transfer.destinationLocationId
              : transfer.sourceLocationId;
          const canApprove =
            transfer.status === "PENDING_APPROVAL" &&
            hasPermission(context.actor, PERMISSIONS.TRANSFERS_APPROVE, {
              businessId: context.business.id,
              locationId: approvalLocationId,
            });
          const canManageEitherSide =
            hasPermission(context.actor, PERMISSIONS.TRANSFERS_CREATE, {
              businessId: context.business.id,
              locationId: transfer.sourceLocationId,
            }) ||
            hasPermission(context.actor, PERMISSIONS.TRANSFERS_CREATE, {
              businessId: context.business.id,
              locationId: transfer.destinationLocationId,
            });
          return {
            id: transfer.id,
            workerName: transfer.worker.user.name ?? "Djelatnik",
            sourceName: transfer.sourceLocation.name,
            destinationName: transfer.destinationLocation.name,
            requestKind: transfer.requestKind,
            startsAt: transfer.startsAt.toISOString(),
            endsAt: transfer.endsAt.toISOString(),
            reason: transfer.reason,
            status: transfer.status,
            requestedByName: transfer.requestedBy.user.name ?? "Korisnik",
            decidedByName: transfer.decidedBy?.user.name ?? null,
            decisionNote: transfer.decisionNote,
            canApprove,
            canCancel:
              transfer.status === "PENDING_APPROVAL" &&
              (isOwner ||
                transfer.requestedByMembershipId ===
                  context.actor.membershipId),
            canRevoke:
              transfer.status === "APPROVED" &&
              (isOwner || canManageEitherSide),
          };
        })}
      />
    </div>
  );
}
