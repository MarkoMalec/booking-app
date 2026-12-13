import { NextResponse } from "next/server";
import { prisma } from "~/lib/prisma";
import { requireLocationPermission } from "~/lib/api/authorization";
import { PERMISSIONS } from "~/lib/authorization/permissions";

type RouteContext = { params: Promise<{ invitationId: string }> };

/** Withdraws a pending invitation; its link stops working at once. */
export async function DELETE(_req: Request, context: RouteContext) {
  const { invitationId } = await context.params;
  const invitation = await prisma.workerInvitation.findUnique({
    where: { id: invitationId },
    select: { locationId: true },
  });
  if (!invitation) {
    return NextResponse.json({ error: "Pozivnica nije pronađena." }, { status: 404 });
  }
  // Checked at the invitation's own location; another business' invitation
  // fails here because its location is not among this actor's locations.
  const access = await requireLocationPermission(
    PERMISSIONS.WORKERS_MANAGE,
    invitation.locationId,
  );
  if (!access.ok) return access.response;

  await prisma.workerInvitation.updateMany({
    where: {
      id: invitationId,
      businessId: access.context.business.id,
      acceptedAt: null,
      revokedAt: null,
    },
    data: { revokedAt: new Date() },
  });
  return NextResponse.json({ ok: true });
}
