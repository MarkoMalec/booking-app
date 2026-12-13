"use server";

import bcrypt from "bcryptjs";
import { Prisma } from "@prisma/client";
import { prisma } from "~/lib/prisma";
import { signIn } from "~/server/auth";
import { checkLimit } from "~/lib/billing/access";
import {
  acceptInvitationSchema,
  type AcceptInvitationSchema,
} from "~/schema/register";
import { createWorkerAccount } from "~/lib/workers/createWorkerAccount";
import { getWorkerInvitationByToken } from "~/lib/workers/invitations";

export type AcceptInvitationResult =
  | { success: true }
  | {
      error: string;
      fieldErrors?: Partial<Record<keyof AcceptInvitationSchema, string[]>>;
    };

const UNAVAILABLE = "Pozivnica više ne vrijedi. Zatražite novu.";

class InvitationUsedError extends Error {}

/** Opens the invited worker's account, joins them to the team and signs in. */
export async function acceptWorkerInvitation(
  token: string,
  formData: AcceptInvitationSchema,
): Promise<AcceptInvitationResult> {
  const parsed = acceptInvitationSchema.safeParse(formData);
  if (!parsed.success) {
    return {
      error: "Provjerite unesene podatke.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const invitation = await getWorkerInvitationByToken(token);
  if (invitation?.status !== "valid") return { error: UNAVAILABLE };

  const limit = await checkLimit(invitation.businessId, "workers");
  if (!limit.ok) {
    return {
      error:
        "Salon je dosegao broj djelatnika u svom paketu. Javite se osobi koja vas je pozvala.",
    };
  }

  const { name, password } = parsed.data;
  const passwordHash = await bcrypt.hash(password, 12);

  try {
    await prisma.$transaction(async (tx) => {
      // Claim first so a double submit cannot use the link twice.
      const { count } = await tx.workerInvitation.updateMany({
        where: { id: invitation.id, acceptedAt: null, revokedAt: null },
        data: { acceptedAt: new Date() },
      });
      if (count === 0) throw new InvitationUsedError();
      await createWorkerAccount(tx, {
        businessId: invitation.businessId,
        locationId: invitation.locationId,
        name,
        email: invitation.email,
        passwordHash,
        createdByMembershipId: invitation.invitedByMembershipId,
        // Only the invitee's mailbox received the link.
        emailVerified: new Date(),
      });
    });
  } catch (error) {
    if (error instanceof InvitationUsedError) return { error: UNAVAILABLE };
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return {
        error: "Za ovu e-mail adresu već postoji račun. Prijavite se.",
      };
    }
    console.error("Accepting worker invitation failed:", error);
    return { error: "Pridruživanje nije uspjelo. Pokušajte ponovno." };
  }

  try {
    await signIn("credentials", {
      redirect: false,
      email: invitation.email,
      password,
    });
  } catch (error) {
    console.error("Post-invitation sign-in failed:", error);
    return {
      error: "Račun je otvoren, ali prijava nije uspjela. Prijavite se ručno.",
    };
  }
  return { success: true };
}
