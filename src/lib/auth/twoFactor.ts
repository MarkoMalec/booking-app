import { randomInt } from "node:crypto";
import { cookies } from "next/headers";
import { decode, encode } from "next-auth/jwt";
import { prisma } from "~/lib/prisma";
import { signIn } from "~/server/auth";
import { REMEMBER_SECONDS } from "~/server/auth/config";
import { sendTwoFactorCode } from "~/lib/email/account";
import {
  consumeAttempt,
  EMAIL_CODE_THROTTLE,
  resetAttempts,
  throttleMessage,
  TWO_FACTOR_THROTTLE,
} from "./rateLimit";
import { issueSignInTicket, storeToken, takeToken } from "./tokens";
import { authSecret } from "./secrets";
import { decryptSecret, totpStep } from "./totp";
import { CODE_PATTERN, EMAIL_RESEND_SECONDS } from "~/schema/login";

export { encryptSecret, newAuthenticatorKey } from "./totp";

/**
 * Two-step sign-in: after the password, a six-digit code from an
 * authenticator app or from an e-mail. Everything here runs on the server.
 */

const EMAIL_CODE_TTL_SECONDS = 10 * 60;
const PENDING_SECONDS = 15 * 60;

/* --------------------------------------------------------- sealed cookies */

/** Encrypted, tamper-proof cookies (the same JWE NextAuth uses for sessions). */
async function writeSealed(
  name: string,
  payload: Record<string, unknown>,
  maxAge: number,
) {
  const secret = authSecret();
  const value = await encode({ token: payload, secret, salt: name, maxAge });
  (await cookies()).set(name, value, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge,
  });
}

async function readSealed<T>(name: string): Promise<T | null> {
  const value = (await cookies()).get(name)?.value;
  if (!value) return null;
  try {
    const secret = authSecret();
    return await decode<T>({ token: value, secret, salt: name });
  } catch {
    return null;
  }
}

async function clearSealed(name: string) {
  (await cookies()).delete(name);
}

const PENDING_COOKIE = "sloth.2fa";
const TRUST_COOKIE = "sloth.2fa-trust";
const SETUP_COOKIE = "sloth.2fa-setup";

/** The password was right; the code is still to come. */
type PendingSignIn = { sub: string; remember: boolean };

export const startPendingSignIn = (userId: string, remember: boolean) =>
  writeSealed(PENDING_COOKIE, { sub: userId, remember }, PENDING_SECONDS);
export const readPendingSignIn = () => readSealed<PendingSignIn>(PENDING_COOKIE);
export const clearPendingSignIn = () => clearSealed(PENDING_COOKIE);

type TwoFactorUser = { id: string; twoFactorEnabledAt: Date | null };

/**
 * A browser that passed the second step with "Zapamti me" skips it for 90
 * days. Bound to when two-step was turned on, so turning it off and on again
 * forgets every trusted browser.
 */
export async function isTrustedBrowser(user: TwoFactorUser) {
  const trust = await readSealed<{ sub: string; v: number }>(TRUST_COOKIE);
  return (
    !!user.twoFactorEnabledAt &&
    trust?.sub === user.id &&
    trust.v === user.twoFactorEnabledAt.getTime()
  );
}

export async function trustBrowser(user: TwoFactorUser) {
  if (!user.twoFactorEnabledAt) return;
  await writeSealed(
    TRUST_COOKIE,
    { sub: user.id, v: user.twoFactorEnabledAt.getTime() },
    REMEMBER_SECONDS,
  );
}

export const forgetBrowser = () => clearSealed(TRUST_COOKIE);

/** An authenticator key being connected, until a code confirms it. */
export const startAppSetup = (userId: string, secret: string) =>
  writeSealed(SETUP_COOKIE, { sub: userId, secret }, PENDING_SECONDS);
export const readAppSetup = () =>
  readSealed<{ sub: string; secret: string }>(SETUP_COOKIE);
export const clearAppSetup = () => clearSealed(SETUP_COOKIE);

/* ---------------------------------------------------------- e-mail codes */

const emailIdentifier = (userId: string) => `2fa-email:${userId}`;

export type CodeSendResult = { ok: true } | { ok: false; error: string };

/**
 * Sends a new six-digit code; the previous one stops working. Held back for
 * 30 seconds after a send, and capped per quarter hour.
 */
export async function sendEmailCode(user: {
  id: string;
  email: string | null;
  name: string | null;
}): Promise<CodeSendResult> {
  if (!user.email) return { ok: false, error: "Račun nema email adresu." };
  const identifier = emailIdentifier(user.id);

  const previous = await prisma.verificationToken.findFirst({
    where: { identifier },
    select: { expires: true },
  });
  const sentAt = previous
    ? previous.expires.getTime() - EMAIL_CODE_TTL_SECONDS * 1000
    : 0;
  if (Date.now() - sentAt < EMAIL_RESEND_SECONDS * 1000) {
    return { ok: false, error: "Kod je upravo poslan. Pričekajte trenutak." };
  }

  const throttle = await consumeAttempt(
    `2fa-email:id:${user.id}`,
    EMAIL_CODE_THROTTLE,
  );
  if (!throttle.allowed) {
    return { ok: false, error: throttleMessage(throttle.retryAfterSeconds) };
  }

  const code = randomInt(0, 1_000_000).toString().padStart(6, "0");
  await storeToken(identifier, code, EMAIL_CODE_TTL_SECONDS);
  const sent = await sendTwoFactorCode({
    to: user.email,
    name: user.name ?? "",
    code,
  });

  if (!sent.ok && sent.reason === "NOT_CONFIGURED" && process.env.NODE_ENV !== "production") {
    // Local development without Resend: the code goes to the server console.
    console.info(`[2FA] Kod za ${user.email}: ${code}`);
    return { ok: true };
  }
  if (!sent.ok) {
    // Nothing reached the inbox, so the code is void and the cooldown lifted.
    await prisma.verificationToken.deleteMany({ where: { identifier } });
    return { ok: false, error: "Slanje emaila nije uspjelo. Pokušajte ponovno." };
  }
  return { ok: true };
}

/* -------------------------------------------------------------- checking */

export type CodeMethod = "app" | "email";

/**
 * Checks a code against the account, with a per-account guess limit. A good
 * app code claims its step atomically, so it can't be replayed in parallel.
 */
export async function checkCode(
  user: { id: string; totpSecret: string | null; totpLastStep: number | null },
  method: CodeMethod,
  code: string,
  /** A key being connected, not yet saved on the account. */
  pendingSecret?: string,
): Promise<{ ok: true; step: number | null } | { ok: false; error: string }> {
  const throttleKey = `2fa:id:${user.id}`;
  const throttle = await consumeAttempt(throttleKey, TWO_FACTOR_THROTTLE);
  if (!throttle.allowed) {
    return { ok: false, error: throttleMessage(throttle.retryAfterSeconds) };
  }

  let ok = false;
  let step: number | null = null;
  if (!CODE_PATTERN.test(code)) {
    ok = false;
  } else if (method === "email") {
    ok = await takeToken(emailIdentifier(user.id), code);
  } else if (pendingSecret) {
    step = totpStep(pendingSecret, code, null);
    ok = step !== null;
  } else {
    const secret = user.totpSecret && decryptSecret(user.totpSecret);
    step = secret ? totpStep(secret, code, user.totpLastStep) : null;
    if (step !== null) {
      const { count } = await prisma.user.updateMany({
        where: {
          id: user.id,
          OR: [{ totpLastStep: null }, { totpLastStep: { lt: step } }],
        },
        data: { totpLastStep: step },
      });
      ok = count === 1;
    }
  }

  if (!ok) {
    return {
      ok: false,
      error:
        method === "email"
          ? "Kod nije ispravan ili je istekao."
          : "Kod nije ispravan. Upišite novi iz aplikacije.",
    };
  }
  await resetAttempts(throttleKey);
  return { ok: true, step };
}

/* --------------------------------------------------------------- sign in */

/**
 * Creates the session once every check has passed. NextAuth only ever sees a
 * one-minute ticket, never the password.
 */
export async function completeSignIn(
  userId: string,
  remember: boolean,
): Promise<boolean> {
  try {
    const ticket = await issueSignInTicket(userId, remember);
    await signIn("credentials", { ticket, redirect: false });
    return true;
  } catch (error) {
    console.error("Completing sign-in failed:", error);
    return false;
  }
}
