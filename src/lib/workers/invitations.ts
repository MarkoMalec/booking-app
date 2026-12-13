import { createHash, randomBytes } from "node:crypto";
import { prisma } from "~/lib/prisma";
import { appUrl } from "~/lib/auth/verification";
import { sendWorkerInvitation } from "~/lib/email/account";

const INVITATION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

export const hashInvitationToken = (token: string) =>
  createHash("sha256").update(token).digest("hex");

export function workerInvitationUrl(token: string) {
  return `${appUrl()}/pozivnica/${token}`;
}

/**
 * Creates an invitation (replacing a pending one for the same address in this
 * business) and e-mails the link. Callers check permissions first. When the
 * mail does not go out the invitation is revoked again, so a link nobody
 * received can never be used.
 */
export async function issueWorkerInvitation(input: {
  businessId: string;
  businessName: string;
  location: { id: string; name: string };
  email: string;
  name?: string | null;
  inviter: { membershipId: string; name: string };
}): Promise<{ ok: true } | { ok: false; reason: "NOT_CONFIGURED" | "SEND_FAILED" }> {
  const token = randomBytes(32).toString("base64url");
  const invitation = await prisma.$transaction(async (tx) => {
    await tx.workerInvitation.updateMany({
      where: {
        businessId: input.businessId,
        email: input.email,
        acceptedAt: null,
        revokedAt: null,
      },
      data: { revokedAt: new Date() },
    });
    return tx.workerInvitation.create({
      data: {
        businessId: input.businessId,
        locationId: input.location.id,
        email: input.email,
        name: input.name?.trim() ? input.name.trim() : null,
        tokenHash: hashInvitationToken(token),
        invitedByMembershipId: input.inviter.membershipId,
        expiresAt: new Date(Date.now() + INVITATION_TTL_MS),
      },
      select: { id: true },
    });
  });

  const sent = await sendWorkerInvitation({
    to: input.email,
    url: workerInvitationUrl(token),
    name: input.name ?? "",
    inviter: input.inviter.name,
    businessName: input.businessName,
    locationName: input.location.name,
  });
  if (sent.ok) return { ok: true };

  await prisma.workerInvitation.updateMany({
    where: { id: invitation.id, acceptedAt: null },
    data: { revokedAt: new Date() },
  });
  console.error("Worker invitation e-mail failed:", sent.reason, sent.error);
  return { ok: false, reason: sent.reason };
}

export type WorkerInvitationStatus =
  | "valid"
  | "expired"
  | "revoked"
  | "accepted";

export async function getWorkerInvitationByToken(token: string) {
  if (!TOKEN_PATTERN.test(token)) return null;
  const invitation = await prisma.workerInvitation.findUnique({
    where: { tokenHash: hashInvitationToken(token) },
    select: {
      id: true,
      businessId: true,
      locationId: true,
      email: true,
      name: true,
      expiresAt: true,
      acceptedAt: true,
      revokedAt: true,
      invitedByMembershipId: true,
      location: { select: { name: true, status: true } },
      business: {
        select: { slug: true, settings: { select: { businessName: true } } },
      },
      invitedBy: { select: { user: { select: { name: true } } } },
    },
  });
  if (!invitation) return null;

  const status: WorkerInvitationStatus = invitation.acceptedAt
    ? "accepted"
    : invitation.revokedAt || invitation.location.status !== "ACTIVE"
      ? "revoked"
      : invitation.expiresAt <= new Date()
        ? "expired"
        : "valid";
  return {
    ...invitation,
    status,
    businessName: invitation.business.settings?.businessName ?? "Salon",
    inviterName: invitation.invitedBy?.user.name ?? null,
  };
}

export type PendingWorkerInvitation = {
  id: string;
  email: string;
  name: string | null;
  locationId: string;
  locationName: string;
  inviterName: string | null;
  createdAt: string;
  expiresAt: string;
};

/** Pending (and recently expired, so they can be resent) invitations. */
export async function listWorkerInvitations(
  businessId: string,
  locationIds: string[],
): Promise<PendingWorkerInvitation[]> {
  const rows = await prisma.workerInvitation.findMany({
    where: {
      businessId,
      locationId: { in: locationIds },
      acceptedAt: null,
      revokedAt: null,
      expiresAt: { gt: new Date(Date.now() - INVITATION_TTL_MS) },
    },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      email: true,
      name: true,
      locationId: true,
      createdAt: true,
      expiresAt: true,
      location: { select: { name: true } },
      invitedBy: { select: { user: { select: { name: true } } } },
    },
  });
  return rows.map((row) => ({
    id: row.id,
    email: row.email,
    name: row.name,
    locationId: row.locationId,
    locationName: row.location.name,
    inviterName: row.invitedBy?.user.name ?? null,
    createdAt: row.createdAt.toISOString(),
    expiresAt: row.expiresAt.toISOString(),
  }));
}
