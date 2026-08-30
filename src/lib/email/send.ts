import { renderBookingEmail } from "~/emails";
import type { BookingEmailData } from "~/emails/types";
import { env } from "~/env";
import { emailAutomationFromSettings } from "~/lib/email/automation";
import {
  emailTemplateSettingsFromSettings,
  type EmailTemplateSettings,
  type EmailTemplateType,
} from "~/lib/email/design";
import { getEmailSender, getResendClient } from "~/lib/email/resend";
import { getBusinessEntitlements } from "~/lib/billing/access";
import { prisma } from "~/lib/prisma";

export const EMAIL_SETTINGS_SELECT = {
  brandColors: true,
  brandFontFamily: true,
  brandLogoUrl: true,
  emailDesign: true,
  emailTemplates: true,
  emailAutomation: true,
} as const;

const EMAIL_SETTINGS_FALLBACK = {
  brandColors: null,
  brandFontFamily: "POPPINS",
  brandLogoUrl: null,
  emailDesign: null,
  emailTemplates: null,
  emailAutomation: null,
};

/** Owner-configured design, per-template options and automation rules. */
export async function loadEmailSettings(businessId: string) {
  const settings =
    (await prisma.businessSettings.findUnique({
      where: { businessId },
      select: EMAIL_SETTINGS_SELECT,
    })) ?? EMAIL_SETTINGS_FALLBACK;
  return {
    templates: emailTemplateSettingsFromSettings(settings),
    automation: emailAutomationFromSettings(settings),
  };
}

/** Owner-configured design + per-template options for one business. */
export async function loadEmailTemplateSettings(businessId: string) {
  return (await loadEmailSettings(businessId)).templates;
}

export type SendBookingEmailResult =
  | { ok: true; id: string | null }
  | {
      ok: false;
      reason: "NOT_CONFIGURED" | "SEND_FAILED" | "PLAN_RESTRICTED";
      error?: string;
    };

/**
 * Renders one of the four booking templates with the business' own design and
 * sends it through Resend.
 *
 * Never throws: booking creation, modification and cancellation must succeed
 * even when e-mail delivery does not. Inspect the result to log or retry.
 *
 * This is the single place every booking e-mail passes through, which is why
 * the plan check lives here: a demo business must never send mail to a real
 * client, and no caller can bypass the rule by forgetting to check.
 */
export async function sendBookingEmail({
  businessId,
  type,
  to,
  data,
  replyTo,
  settings,
}: {
  businessId: string;
  type: EmailTemplateType;
  to: string | string[];
  data: BookingEmailData;
  replyTo?: string;
  /** Pass when the caller already loaded them, to avoid a second query. */
  settings?: EmailTemplateSettings;
}): Promise<SendBookingEmailResult> {
  const entitlements = await getBusinessEntitlements(businessId);
  if (!entitlements.features.emailSending) {
    return { ok: false, reason: "PLAN_RESTRICTED" };
  }

  const resend = getResendClient();
  const from = getEmailSender();
  if (!resend || !from) return { ok: false, reason: "NOT_CONFIGURED" };

  const resolved = settings ?? (await loadEmailTemplateSettings(businessId));
  const { subject, html, text } = renderBookingEmail(type, data, resolved);

  try {
    const response = await resend.emails.send({
      from,
      to,
      subject,
      html,
      text,
      replyTo: replyTo ?? env.EMAIL_REPLY_TO,
    });
    if (response.error) {
      return { ok: false, reason: "SEND_FAILED", error: response.error.message };
    }
    return { ok: true, id: response.data?.id ?? null };
  } catch (error) {
    return {
      ok: false,
      reason: "SEND_FAILED",
      error: error instanceof Error ? error.message : "Unknown Resend error.",
    };
  }
}
