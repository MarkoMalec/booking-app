import { Resend } from "resend";
import { env } from "~/env";

let client: Resend | null = null;

/** `null` when the deployment has no Resend credentials configured. */
export function getResendClient() {
  if (!env.RESEND_API_KEY) return null;
  client ??= new Resend(env.RESEND_API_KEY);
  return client;
}

export function getEmailSender() {
  return env.EMAIL_FROM ?? null;
}

export function isEmailSendingConfigured() {
  return Boolean(env.RESEND_API_KEY && env.EMAIL_FROM);
}
