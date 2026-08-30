"use server";

import bcrypt from "bcryptjs";
import { Prisma } from "@prisma/client";
import { registerSchema, type RegisterSchema } from "~/schema/register";
import { prisma } from "~/lib/prisma";
import { signIn } from "~/server/auth";
import {
  guardAuthAttempt,
  REGISTER_THROTTLE,
  resetAttempts,
  throttleMessage,
} from "~/lib/auth/rateLimit";
import {
  createEmailVerificationToken,
  emailVerificationUrl,
} from "~/lib/auth/verification";
import { sendEmailVerification } from "~/lib/email/account";

const BCRYPT_COST = 12;

export type RegisterResult =
  | { success: true }
  | { error: string; fieldErrors?: Partial<Record<keyof RegisterSchema, string[]>> };

/**
 * Creates the account only. The business and its first location are created
 * afterwards by the onboarding wizard, so a half-filled workspace can never be
 * left behind by an abandoned sign-up.
 */
export async function register(formData: RegisterSchema): Promise<RegisterResult> {
  const parsed = registerSchema.safeParse(formData);
  if (!parsed.success) {
    return {
      error: "Provjerite unesene podatke.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const { name, email, password } = parsed.data;

  const { result: throttle, keys } = await guardAuthAttempt(
    "register",
    email,
    REGISTER_THROTTLE,
  );
  if (!throttle.allowed) {
    return { error: throttleMessage(throttle.retryAfterSeconds) };
  }

  // Owners are ADMIN in the legacy global role catalog; the authorization that
  // actually matters is the OWNER BusinessMembership created during onboarding.
  const adminRole = await prisma.role.findUnique({
    where: { name: "ADMIN" },
    select: { id: true },
  });
  if (!adminRole) {
    console.error('Registration blocked: the "ADMIN" role row is missing.');
    return { error: "Registracija trenutno nije moguća. Pokušajte kasnije." };
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_COST);

  try {
    await prisma.user.create({
      data: {
        name,
        email,
        password: passwordHash,
        roleId: adminRole.id,
      },
      select: { id: true },
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return {
        error: "Račun s tom email adresom već postoji. Prijavite se.",
        fieldErrors: { email: ["Ova email adresa je već u upotrebi."] },
      };
    }
    console.error("Registration failed:", error);
    return { error: "Registracija nije uspjela. Pokušajte ponovno." };
  }

  // Verification is not a gate: the account works immediately and the dashboard
  // nags until the address is confirmed. A failed send must not fail sign-up.
  try {
    const token = await createEmailVerificationToken(email);
    const sent = await sendEmailVerification({
      to: email,
      name,
      url: emailVerificationUrl(token),
    });
    if (!sent.ok) {
      console.warn(`Verification e-mail not delivered (${sent.reason}).`);
    }
  } catch (error) {
    console.error("Verification e-mail failed:", error);
  }

  await Promise.all(keys.map(resetAttempts));

  try {
    await signIn("credentials", { redirect: false, email, password });
  } catch (error) {
    console.error("Post-registration sign-in failed:", error);
    return {
      error: "Račun je otvoren, ali prijava nije uspjela. Prijavite se ručno.",
    };
  }

  return { success: true };
}
