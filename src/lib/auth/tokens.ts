import { createHmac, randomBytes } from "node:crypto";
import { prisma } from "~/lib/prisma";
import { derivedKey } from "./secrets";

/**
 * Short-lived, single-use secrets kept in NextAuth's `VerificationToken` table
 * (sign-in tickets, e-mailed codes). Only a keyed hash is stored, so a database
 * read yields nothing usable.
 */

function hashFor(identifier: string, value: string): string {
  return createHmac("sha256", derivedKey("tokens"))
    .update(`${identifier}:${value}`)
    .digest("hex");
}

/** Replaces whatever `identifier` held with `value`, valid for `ttlSeconds`. */
export async function storeToken(
  identifier: string,
  value: string,
  ttlSeconds: number,
): Promise<void> {
  await prisma.$transaction([
    prisma.verificationToken.deleteMany({ where: { identifier } }),
    prisma.verificationToken.create({
      data: {
        identifier,
        token: hashFor(identifier, value),
        expires: new Date(Date.now() + ttlSeconds * 1000),
      },
    }),
  ]);
}

/** Uses the token up. Atomic: of two concurrent calls only one gets `true`. */
export async function takeToken(
  identifier: string,
  value: string,
): Promise<boolean> {
  const { count } = await prisma.verificationToken.deleteMany({
    where: {
      identifier,
      token: hashFor(identifier, value),
      expires: { gt: new Date() },
    },
  });
  return count === 1;
}

/**
 * The only thing the credentials provider accepts. NextAuth exposes its
 * callback publicly, so it must never take a password: that would skip the
 * second step. A ticket is minted once every check has passed and lives 60s.
 */
export async function issueSignInTicket(
  userId: string,
  remember: boolean,
): Promise<string> {
  const flag = remember ? "1" : "0";
  const secret = randomBytes(32).toString("base64url");
  await storeToken(`sign-in:${userId}:${flag}`, secret, 60);
  return `${userId}.${flag}.${secret}`;
}

export async function redeemSignInTicket(
  ticket: string,
): Promise<{ userId: string; remember: boolean } | null> {
  const [userId, flag, secret, extra] = ticket.split(".");
  if (!userId || !secret || extra !== undefined) return null;
  if (flag !== "0" && flag !== "1") return null;
  const valid = await takeToken(`sign-in:${userId}:${flag}`, secret);
  return valid ? { userId, remember: flag === "1" } : null;
}
