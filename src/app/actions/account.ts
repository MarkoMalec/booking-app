"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "~/lib/prisma";
import { auth } from "~/server/auth";
import {
  changePasswordSchema,
  profileSchema,
  type ChangePasswordSchema,
  type ProfileSchema,
} from "~/schema/register";
import { codeSchema } from "~/schema/login";
import { hashPassword, passwordMatches } from "~/lib/auth/password";
import {
  consumeAttempt,
  LOGIN_THROTTLE,
  resetAttempts,
  throttleMessage,
} from "~/lib/auth/rateLimit";
import {
  checkCode,
  clearAppSetup,
  encryptSecret,
  forgetBrowser,
  newAuthenticatorKey,
  readAppSetup,
  sendEmailCode,
  startAppSetup,
  trustBrowser,
  type CodeMethod,
} from "~/lib/auth/twoFactor";

export type ActionResult<T = object> = ({ ok: true } & T) | { error: string };

const SIGNED_OUT = { error: "Prijavite se ponovno." };

async function currentUser() {
  const id = (await auth())?.user?.id;
  if (!id) return null;
  return prisma.user.findUnique({
    where: { id },
    select: {
      id: true,
      email: true,
      name: true,
      password: true,
      twoFactorEnabledAt: true,
      totpSecret: true,
      totpLastStep: true,
    },
  });
}

type CurrentUser = NonNullable<Awaited<ReturnType<typeof currentUser>>>;

/** Re-entering the password guards every change that weakens the account. */
async function confirmPassword(
  user: CurrentUser,
  password: string,
): Promise<string | null> {
  if (typeof password !== "string" || !password) return "Upišite lozinku.";
  const key = `password:id:${user.id}`;
  const throttle = await consumeAttempt(key, LOGIN_THROTTLE);
  if (!throttle.allowed) return throttleMessage(throttle.retryAfterSeconds);
  if (!(await passwordMatches(password, user.password))) {
    return "Lozinka nije ispravna.";
  }
  await resetAttempts(key);
  return null;
}

function refreshDashboard() {
  revalidatePath("/admin", "layout");
}

export async function updateProfile(input: ProfileSchema): Promise<ActionResult> {
  const user = await currentUser();
  if (!user) return SIGNED_OUT;
  const parsed = profileSchema.safeParse(input);
  if (!parsed.success) return { error: "Provjerite unesene podatke." };

  await prisma.user.update({
    where: { id: user.id },
    data: { name: parsed.data.name },
  });
  refreshDashboard();
  return { ok: true };
}

export async function changePassword(
  input: ChangePasswordSchema,
): Promise<ActionResult> {
  const user = await currentUser();
  if (!user) return SIGNED_OUT;
  const parsed = changePasswordSchema.safeParse(input);
  if (!parsed.success) return { error: "Provjerite unesene podatke." };

  const wrong = await confirmPassword(user, parsed.data.currentPassword);
  if (wrong) return { error: wrong };

  await prisma.user.update({
    where: { id: user.id },
    data: { password: await hashPassword(parsed.data.password) },
  });
  return { ok: true };
}

/** A new authenticator key, held in a cookie until a code confirms it. */
export async function beginAppSetup(): Promise<
  ActionResult<{ secret: string; uri: string; qr: string }>
> {
  const user = await currentUser();
  if (!user?.email) return SIGNED_OUT;
  // Replacing a connected app goes through removing it (password) first.
  if (user.totpSecret) return { error: "Aplikacija je već povezana." };

  const key = await newAuthenticatorKey(user.email);
  await startAppSetup(user.id, key.secret);
  return { ok: true, ...key };
}

export async function sendSetupEmailCode(): Promise<ActionResult> {
  const user = await currentUser();
  if (!user) return SIGNED_OUT;
  const sent = await sendEmailCode(user);
  return sent.ok ? { ok: true } : { error: sent.error };
}

/** Turns two-step sign-in on with the method the code proved. */
export async function confirmTwoFactor(input: {
  method: CodeMethod;
  code: string;
}): Promise<ActionResult> {
  const user = await currentUser();
  if (!user) return SIGNED_OUT;
  const parsed = codeSchema.safeParse(input);
  if (!parsed.success) return { error: "Upišite šesteroznamenkasti kod." };
  const { method, code } = parsed.data;

  const setup = method === "app" ? await readAppSetup() : null;
  if (method === "app" && setup?.sub !== user.id) {
    return { error: "Postavljanje je isteklo. Počnite ponovno." };
  }

  const checked = await checkCode(user, method, code, setup?.secret);
  if (!checked.ok) return { error: checked.error };

  const updated = await prisma.user.update({
    where: { id: user.id },
    data: {
      twoFactorEnabledAt: user.twoFactorEnabledAt ?? new Date(),
      ...(setup && {
        totpSecret: encryptSecret(setup.secret),
        totpLastStep: checked.step,
      }),
    },
    select: { id: true, twoFactorEnabledAt: true },
  });
  if (setup) await clearAppSetup();
  // This browser just proved the second factor: don't ask it again soon.
  await trustBrowser(updated);
  refreshDashboard();
  return { ok: true };
}

/** Disconnects the app; codes keep coming by e-mail. */
export async function removeAuthenticator(password: string): Promise<ActionResult> {
  const user = await currentUser();
  if (!user) return SIGNED_OUT;
  const wrong = await confirmPassword(user, password);
  if (wrong) return { error: wrong };

  await prisma.user.update({
    where: { id: user.id },
    data: { totpSecret: null, totpLastStep: null },
  });
  refreshDashboard();
  return { ok: true };
}

export async function disableTwoFactor(password: string): Promise<ActionResult> {
  const user = await currentUser();
  if (!user) return SIGNED_OUT;
  const wrong = await confirmPassword(user, password);
  if (wrong) return { error: wrong };

  await prisma.user.update({
    where: { id: user.id },
    data: { twoFactorEnabledAt: null, totpSecret: null, totpLastStep: null },
  });
  await forgetBrowser();
  refreshDashboard();
  return { ok: true };
}
