import type { Prisma } from "@prisma/client";

type ArchiveDatabase = Pick<
  Prisma.TransactionClient,
  "client" | "waitlistEntry" | "waitlistOffer"
>;

/**
 * Soft-deletes client profiles and hands their phone and e-mail back.
 *
 * The normalized keys carry the `@@unique([businessId, normalized*])`
 * constraints, so an archived profile that kept them would block the same
 * person from ever being entered again -- by a profile nobody can see any more.
 *
 * An archived client must also stop receiving waiting-list offers, and any slot
 * still held for them has to go back to the schedule. A merge moves the
 * requests it wants to keep *before* archiving, so only what is genuinely being
 * abandoned is closed here.
 *
 * `mergedIntoId` is set when the profile was archived by a merge rather than by
 * a deletion, and records where its history went.
 */
export async function archiveClients({
  database,
  businessId,
  clientIds,
  now,
  reason,
  mergedIntoId = null,
}: {
  database: ArchiveDatabase;
  businessId: string;
  clientIds: string[];
  now: Date;
  /** Rendered to staff and to the client on the closed request. */
  reason: string;
  mergedIntoId?: string | null;
}): Promise<number> {
  if (!clientIds.length) return 0;

  const archived = await database.client.updateMany({
    where: { id: { in: clientIds }, businessId, deletedAt: null },
    data: {
      deletedAt: now,
      normalizedPhone: null,
      normalizedEmail: null,
      ...(mergedIntoId ? { mergedIntoId } : {}),
    },
  });
  if (!archived.count) return 0;

  const open = await database.waitlistEntry.findMany({
    where: {
      clientId: { in: clientIds },
      businessId,
      status: { in: ["ACTIVE", "OFFERED"] },
    },
    select: { id: true },
  });
  if (open.length) {
    const ids = open.map((entry) => entry.id);
    await database.waitlistEntry.updateMany({
      where: { id: { in: ids } },
      data: { status: "CANCELLED", closedAt: now, closedReason: reason },
    });
    await database.waitlistOffer.updateMany({
      where: { entryId: { in: ids }, status: "PENDING" },
      data: { status: "EXPIRED", holdsSlot: false, respondedAt: now },
    });
  }
  return archived.count;
}
