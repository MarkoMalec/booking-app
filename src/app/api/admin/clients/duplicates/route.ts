import { NextResponse } from "next/server";
import { duplicateClientGroups } from "~/lib/clients/duplicates";
import { requireMergeAccess } from "~/lib/clients/mergeAccess";
import { prisma } from "~/lib/prisma";

// shortcut: scans at most this many clients in memory; move the grouping into
// SQL once a business has more.
const MAX_SCANNED = 5000;

/** Likely duplicate profiles, for "Spoji duplikate". Owner-only, like merging. */
export async function GET() {
  const access = await requireMergeAccess(false);
  if (!access.ok) return access.response;

  const clients = await prisma.client.findMany({
    where: { businessId: access.businessId, deletedAt: null },
    orderBy: { createdAt: "asc" },
    take: MAX_SCANNED,
    select: { id: true, name: true, normalizedPhone: true },
  });
  return NextResponse.json({
    groups: duplicateClientGroups(clients).slice(0, 50),
  });
}
