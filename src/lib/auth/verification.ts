import { createHash, randomBytes } from "node:crypto";
import { prisma } from "~/lib/prisma";
import { env } from "~/env";

/**
 * E-mail verification links.
 *
 * Reuses NextAuth's `VerificationToken` table. Only the SHA-256 digest of the
 * token is stored, so a database read never yields a usable link; the plaintext
 * exists just long enough to be put in the e-mail.
 *
 * Verification is deliberately non-blocking: a new account can use its demo
 * workspace immediately and is nagged by a banner until it confirms. Confirming
 * is required before a business is activated to a paid plan.
 */

const TOKEN_TTL_HOURS = 24;
const VERIFICATION_PREFIX = "verify-email:";

function digest(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function identifierFor(email: string): string {
  return `${VERIFICATION_PREFIX}${email.trim().toLowerCase()}`;
}

export function appUrl(): string {
  return (env.APP_URL ?? "http://localhost:3001").replace(/\/+$/, "");
}

/** Issues a fresh link, invalidating any earlier one for the same address. */
export async function createEmailVerificationToken(
  email: string,
): Promise<string> {
  const identifier = identifierFor(email);
  const token = randomBytes(32).toString("base64url");

  await prisma.verificationToken.deleteMany({ where: { identifier } });
  await prisma.verificationToken.create({
    data: {
      identifier,
      token: digest(token),
      expires: new Date(Date.now() + TOKEN_TTL_HOURS * 60 * 60 * 1000),
    },
  });

  return token;
}

export function emailVerificationUrl(token: string): string {
  return `${appUrl()}/potvrda-racuna?token=${encodeURIComponent(token)}`;
}

export type VerificationOutcome =
  | { ok: true; email: string; alreadyVerified: boolean }
  | { ok: false; reason: "INVALID" | "EXPIRED" };

/** Single-use: the token row is removed whether it was valid or expired. */
export async function consumeEmailVerificationToken(
  token: string,
): Promise<VerificationOutcome> {
  const hashed = digest(token);
  const record = await prisma.verificationToken.findUnique({
    where: { token: hashed },
  });

  if (!record?.identifier.startsWith(VERIFICATION_PREFIX)) {
    return { ok: false, reason: "INVALID" };
  }

  await prisma.verificationToken.deleteMany({ where: { token: hashed } });

  if (record.expires.getTime() < Date.now()) {
    return { ok: false, reason: "EXPIRED" };
  }

  const email = record.identifier.slice(VERIFICATION_PREFIX.length);
  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true, emailVerified: true },
  });
  if (!user) return { ok: false, reason: "INVALID" };

  if (user.emailVerified) {
    return { ok: true, email, alreadyVerified: true };
  }

  await prisma.user.update({
    where: { id: user.id },
    data: { emailVerified: new Date() },
  });

  return { ok: true, email, alreadyVerified: false };
}
