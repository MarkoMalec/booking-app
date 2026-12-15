import { headers } from "next/headers";
import { prisma } from "~/lib/prisma";

/**
 * Fixed-window throttle for the authentication forms.
 *
 * Backed by the database because the app is deployed to serverless instances:
 * an in-process counter would reset on every cold start. Each caller checks two
 * keys — the client IP and the submitted e-mail — so neither a single attacker
 * hammering many accounts nor a distributed attempt on one account gets through
 * unnoticed.
 *
 * Failures to reach the throttle table must never lock users out, so every
 * helper degrades to "allowed" if the query throws.
 */

export type ThrottleRule = {
  /** Attempts permitted inside one window. */
  limit: number;
  /** Window length in seconds. */
  windowSeconds: number;
  /** How long to refuse further attempts once the limit is hit, in seconds. */
  blockSeconds: number;
};

export const LOGIN_THROTTLE: ThrottleRule = {
  limit: 8,
  windowSeconds: 15 * 60,
  blockSeconds: 15 * 60,
};

export const REGISTER_THROTTLE: ThrottleRule = {
  limit: 5,
  windowSeconds: 60 * 60,
  blockSeconds: 60 * 60,
};

/**
 * Re-sending the verification e-mail is free to trigger but costs a real send,
 * so it is capped harder than sign-in: a handful per hour is plenty for someone
 * whose message went missing, and stops the button from being a spam button.
 */
export const RESEND_VERIFICATION_THROTTLE: ThrottleRule = {
  limit: 3,
  windowSeconds: 60 * 60,
  blockSeconds: 60 * 60,
};

/**
 * Guesses at a six-digit code, per account. A million codes against 6 tries a
 * quarter hour (and app codes that change every 30s) leaves nothing to gain.
 */
export const TWO_FACTOR_THROTTLE: ThrottleRule = {
  limit: 6,
  windowSeconds: 15 * 60,
  blockSeconds: 15 * 60,
};

/** E-mailed codes, per account: each one is a real send. */
export const EMAIL_CODE_THROTTLE: ThrottleRule = {
  limit: 5,
  windowSeconds: 15 * 60,
  blockSeconds: 15 * 60,
};

export type ThrottleResult =
  { allowed: true } | { allowed: false; retryAfterSeconds: number };

const ALLOWED: ThrottleResult = { allowed: true };

/** Best-effort client IP from the proxy headers Vercel and most hosts set. */
export async function clientIp(): Promise<string> {
  const requestHeaders = await headers();
  const forwarded = requestHeaders.get("x-forwarded-for");
  const first = forwarded?.split(",")[0]?.trim();
  return first?.length
    ? first
    : (requestHeaders.get("x-real-ip")?.trim() ?? "unknown");
}

/**
 * Records one attempt against `key` and reports whether it may proceed.
 * Call before doing the expensive work, once per attempt.
 */
export async function consumeAttempt(
  key: string,
  rule: ThrottleRule,
): Promise<ThrottleResult> {
  const now = new Date();
  try {
    const existing = await prisma.authThrottle.findUnique({ where: { key } });

    if (existing?.blockedUntil && existing.blockedUntil > now) {
      return {
        allowed: false,
        retryAfterSeconds: Math.ceil(
          (existing.blockedUntil.getTime() - now.getTime()) / 1000,
        ),
      };
    }

    const windowExpired =
      !existing ||
      now.getTime() - existing.windowStartsAt.getTime() >=
        rule.windowSeconds * 1000;

    const attempts = windowExpired ? 1 : existing.attempts + 1;
    const exceeded = attempts > rule.limit;
    const blockedUntil = exceeded
      ? new Date(now.getTime() + rule.blockSeconds * 1000)
      : null;

    await prisma.authThrottle.upsert({
      where: { key },
      create: { key, attempts, windowStartsAt: now, blockedUntil },
      update: {
        attempts,
        blockedUntil,
        ...(windowExpired ? { windowStartsAt: now } : {}),
      },
    });

    return exceeded
      ? { allowed: false, retryAfterSeconds: rule.blockSeconds }
      : ALLOWED;
  } catch (error) {
    console.error("Auth throttle unavailable:", error);
    return ALLOWED;
  }
}

/** Clears a key after a successful attempt so honest users are never punished. */
export async function resetAttempts(key: string): Promise<void> {
  try {
    await prisma.authThrottle.deleteMany({ where: { key } });
  } catch (error) {
    console.error("Auth throttle reset failed:", error);
  }
}

/** Checks the IP and identity keys for one form together. */
export async function guardAuthAttempt(
  action: "login" | "register" | "resend-verification",
  identifier: string,
  rule: ThrottleRule,
): Promise<{ result: ThrottleResult; keys: string[] }> {
  const ip = await clientIp();
  const keys = [
    `${action}:ip:${ip}`,
    `${action}:id:${identifier.trim().toLowerCase()}`,
  ];
  for (const key of keys) {
    const result = await consumeAttempt(key, rule);
    if (!result.allowed) return { result, keys };
  }
  return { result: ALLOWED, keys };
}

export function throttleMessage(retryAfterSeconds: number): string {
  const minutes = Math.max(1, Math.ceil(retryAfterSeconds / 60));
  return `Previše pokušaja. Pokušajte ponovno za ${minutes} ${minutes === 1 ? "minutu" : "minuta"}.`;
}
