import { NextResponse } from "next/server";
import { requireLocationPermission } from "~/lib/api/authorization";
import type { Permission } from "~/lib/authorization/permissions";
import { PERMISSIONS } from "~/lib/authorization/permissions";
import { prisma } from "~/lib/prisma";

/**
 * Resolves a waiting-list entry and checks the caller may act on it *at the
 * location the entry belongs to*, not at whichever location happens to be
 * active in the dashboard.
 */
export async function authorizeWaitlistEntry(
  entryId: string,
  permission: Permission = PERMISSIONS.WAITLIST_MANAGE,
) {
  const notFound = {
    ok: false as const,
    response: NextResponse.json(
      { error: "Prijava nije pronađena." },
      { status: 404 },
    ),
  };

  const entry = await prisma.waitlistEntry.findUnique({
    where: { id: entryId },
    select: {
      id: true,
      businessId: true,
      locationId: true,
      status: true,
      name: true,
      email: true,
    },
  });
  if (!entry) return notFound;

  const access = await requireLocationPermission(permission, entry.locationId);
  if (!access.ok) return access;
  if (access.context.business.id !== entry.businessId) return notFound;

  return { ok: true as const, entry, access };
}
