"use server";

import { prisma } from "~/lib/prisma";
import { auth } from "~/server/auth";
import {
  guardAuthAttempt,
  RESEND_VERIFICATION_THROTTLE,
  throttleMessage,
} from "~/lib/auth/rateLimit";
import {
  createEmailVerificationToken,
  emailVerificationUrl,
} from "~/lib/auth/verification";
import { sendEmailVerification } from "~/lib/email/account";

export type ResendVerificationResult =
  { success: true; message: string } | { success: false; error: string };

/**
 * Re-issues the account verification link for the signed-in user.
 *
 * Reuses the same token flow as registration: `createEmailVerificationToken`
 * deletes any earlier token for the address before storing the new digest, so
 * an older link stops working the moment a new one is sent and only one link is
 * ever live. Rate-limited per IP and per address so the button cannot be turned
 * into a way to mail somebody repeatedly.
 */
export async function resendEmailVerification(): Promise<ResendVerificationResult> {
  const session = await auth();
  if (!session?.user?.id) {
    return { success: false, error: "Prijavite se kako biste poslali email." };
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { name: true, email: true, emailVerified: true },
  });
  if (!user?.email) {
    return { success: false, error: "Na računu nije spremljena email adresa." };
  }
  if (user.emailVerified) {
    return { success: true, message: "Email adresa je već potvrđena." };
  }

  const { result: throttle } = await guardAuthAttempt(
    "resend-verification",
    user.email,
    RESEND_VERIFICATION_THROTTLE,
  );
  if (!throttle.allowed) {
    return {
      success: false,
      error: throttleMessage(throttle.retryAfterSeconds),
    };
  }

  try {
    const token = await createEmailVerificationToken(user.email);
    const sent = await sendEmailVerification({
      to: user.email,
      name: user.name ?? "",
      url: emailVerificationUrl(token),
    });
    if (!sent.ok) {
      console.warn(`Verification e-mail not delivered (${sent.reason}).`);
      return {
        success: false,
        error:
          "Email trenutno nije moguće poslati. Pokušajte ponovno za nekoliko minuta.",
      };
    }
  } catch (error) {
    console.error("Verification e-mail resend failed:", error);
    return {
      success: false,
      error: "Slanje emaila nije uspjelo. Pokušajte ponovno.",
    };
  }

  return {
    success: true,
    message: `Nova poveznica poslana je na ${user.email}. Vrijedi 24 sata.`,
  };
}
