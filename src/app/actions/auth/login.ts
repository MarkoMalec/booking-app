"use server";

import { codeSchema, loginSchema, type LoginSchema } from "~/schema/login";
import { prisma } from "~/lib/prisma";
import {
  guardAuthAttempt,
  LOGIN_THROTTLE,
  resetAttempts,
  throttleMessage,
} from "~/lib/auth/rateLimit";
import { passwordMatches } from "~/lib/auth/password";
import {
  checkCode,
  clearPendingSignIn,
  completeSignIn,
  forgetBrowser,
  isTrustedBrowser,
  readPendingSignIn,
  sendEmailCode,
  startPendingSignIn,
  trustBrowser,
  type CodeMethod,
} from "~/lib/auth/twoFactor";

const SIGN_IN_FAILED = "Prijava nije uspjela. Pokušajte ponovno.";
const EXPIRED = "Prijava je istekla. Upišite lozinku ponovno.";

/** The second step the form should show. */
export type TwoFactorChallenge = {
  hasApp: boolean;
  /** A code was e-mailed already (accounts without an app). */
  emailSent: boolean;
  error?: string;
};

export type LoginResult =
  | { success: true }
  | { twoFactor: TwoFactorChallenge }
  | { error: string; restart?: boolean };

const userSelect = {
  id: true,
  email: true,
  name: true,
  password: true,
  twoFactorEnabledAt: true,
  totpSecret: true,
  totpLastStep: true,
} as const;

/** Step one: e-mail and password. */
export async function login(input: LoginSchema): Promise<LoginResult> {
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) return { error: "Provjerite unesene podatke." };
  const { email, password, remember } = parsed.data;

  const { result: throttle, keys } = await guardAuthAttempt(
    "login",
    email,
    LOGIN_THROTTLE,
  );
  if (!throttle.allowed) {
    return { error: throttleMessage(throttle.retryAfterSeconds) };
  }

  const user = await prisma.user.findUnique({
    where: { email },
    select: userSelect,
  });
  if (!(await passwordMatches(password, user?.password)) || !user) {
    return { error: "Pogrešna lozinka ili email." };
  }
  await Promise.all(keys.map(resetAttempts));

  if (!user.twoFactorEnabledAt || (remember && (await isTrustedBrowser(user)))) {
    return (await completeSignIn(user.id, remember))
      ? { success: true }
      : { error: SIGN_IN_FAILED };
  }

  await startPendingSignIn(user.id, remember);
  if (user.totpSecret) return { twoFactor: { hasApp: true, emailSent: false } };

  const sent = await sendEmailCode(user);
  return {
    twoFactor: {
      hasApp: false,
      emailSent: sent.ok,
      error: sent.ok ? undefined : sent.error,
    },
  };
}

async function pendingUser() {
  const pending = await readPendingSignIn();
  if (!pending) return null;
  const user = await prisma.user.findUnique({
    where: { id: pending.sub },
    select: userSelect,
  });
  return user?.twoFactorEnabledAt ? { user, remember: pending.remember } : null;
}

/** Step two: the six-digit code. */
export async function verifyLoginCode(input: {
  method: CodeMethod;
  code: string;
}): Promise<LoginResult> {
  const parsed = codeSchema.safeParse(input);
  if (!parsed.success) return { error: "Upišite šesteroznamenkasti kod." };

  const pending = await pendingUser();
  if (!pending) return { error: EXPIRED, restart: true };
  const { user, remember } = pending;

  const checked = await checkCode(user, parsed.data.method, parsed.data.code);
  if (!checked.ok) return { error: checked.error };

  await clearPendingSignIn();
  await (remember ? trustBrowser(user) : forgetBrowser());
  return (await completeSignIn(user.id, remember))
    ? { success: true }
    : { error: SIGN_IN_FAILED, restart: true };
}

/** "Pošalji kod na email" in step two. */
export async function sendLoginEmailCode(): Promise<
  { ok: true } | { error: string; restart?: boolean }
> {
  const pending = await pendingUser();
  if (!pending) return { error: EXPIRED, restart: true };
  const sent = await sendEmailCode(pending.user);
  return sent.ok ? { ok: true } : { error: sent.error };
}

/** "Natrag" in step two. */
export async function cancelLogin(): Promise<void> {
  await clearPendingSignIn();
}
