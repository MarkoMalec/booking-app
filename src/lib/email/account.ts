import { getEmailSender, getResendClient } from "~/lib/email/resend";
import {
  renderEmailVerification,
  renderTwoFactorCode,
  renderWorkerInvitation,
  type WorkerInvitationEmailData,
} from "~/emails/account-verification";

/**
 * Platform account e-mail (verification, and later password reset).
 *
 * Deliberately separate from the business-configurable booking send path: those
 * e-mails carry a business' own branding and are gated by its plan, while these
 * use the fixed Sloth platform theme and must still send for a demo account.
 *
 * Never throws — a failed e-mail must not fail registration.
 */

export type AccountEmailResult =
  | { ok: true; id: string | null }
  | { ok: false; reason: "NOT_CONFIGURED" | "SEND_FAILED"; error?: string };

const VERIFICATION_IMAGE_PATH = "/assets/sloth-poses/sloth-waving.png";

function verificationImageUrl(verificationUrl: string): string | undefined {
  try {
    return new URL(VERIFICATION_IMAGE_PATH, verificationUrl).toString();
  } catch {
    // Rendering must remain non-throwing even if a caller supplies a bad URL.
    return undefined;
  }
}

async function send(
  to: string,
  subject: string,
  html: string,
  text: string,
): Promise<AccountEmailResult> {
  const client = getResendClient();
  const from = getEmailSender();
  if (!client || !from) {
    console.warn(
      `Account e-mail "${subject}" not sent: Resend is not configured.`,
    );
    return { ok: false, reason: "NOT_CONFIGURED" };
  }

  try {
    const response = await client.emails.send({
      from,
      to,
      subject,
      html,
      text,
    });
    if (response.error) {
      return {
        ok: false,
        reason: "SEND_FAILED",
        error: response.error.message,
      };
    }
    return { ok: true, id: response.data?.id ?? null };
  } catch (error) {
    return {
      ok: false,
      reason: "SEND_FAILED",
      error: error instanceof Error ? error.message : undefined,
    };
  }
}

export function sendEmailVerification({
  to,
  name,
  url,
}: {
  to: string;
  name: string;
  url: string;
}): Promise<AccountEmailResult> {
  const { subject, html, text } = renderEmailVerification({
    name,
    url,
    imageUrl: verificationImageUrl(url),
  });
  return send(to, subject, html, text);
}

export function sendWorkerInvitation({
  to,
  ...data
}: Omit<WorkerInvitationEmailData, "imageUrl"> & {
  to: string;
}): Promise<AccountEmailResult> {
  const { subject, html, text } = renderWorkerInvitation({
    ...data,
    imageUrl: verificationImageUrl(data.url),
  });
  return send(to, subject, html, text);
}

export function sendTwoFactorCode({
  to,
  name,
  code,
}: {
  to: string;
  name: string;
  code: string;
}): Promise<AccountEmailResult> {
  const { subject, html, text } = renderTwoFactorCode({ name, code });
  return send(to, subject, html, text);
}
