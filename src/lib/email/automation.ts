import { z } from "zod";

/**
 * Owner-configurable rules for the e-mails the system sends on its own.
 *
 * "Booking changed" is deliberately absent: staff move appointments in the
 * scheduler constantly, so that e-mail is only ever sent from an explicit
 * "notify client" action.
 */

export const MIN_REMINDER_LEAD_MINUTES = 15;
export const MAX_REMINDER_LEAD_MINUTES = 7 * 24 * 60;

export const emailAutomationSchema = z
  .object({
    /** Confirmation e-mail when a booking is created. */
    sendBookingConfirmed: z.boolean(),
    /** Reminder e-mail before the visit. */
    sendBookingReminder: z.boolean(),
    reminderLeadMinutes: z
      .number()
      .int()
      .min(MIN_REMINDER_LEAD_MINUTES)
      .max(MAX_REMINDER_LEAD_MINUTES),
    /** Pre-checks "notify client" in every cancel confirmation dialog. */
    notifyOnCancelByDefault: z.boolean(),
  })
  .strict();

export type EmailAutomation = z.infer<typeof emailAutomationSchema>;

export const DEFAULT_EMAIL_AUTOMATION: EmailAutomation = {
  sendBookingConfirmed: true,
  sendBookingReminder: true,
  reminderLeadMinutes: 120,
  notifyOnCancelByDefault: true,
};

export function emailAutomationFromSettings(settings: {
  emailAutomation: unknown;
}): EmailAutomation {
  const stored =
    typeof settings.emailAutomation === "object" &&
    settings.emailAutomation !== null &&
    !Array.isArray(settings.emailAutomation)
      ? settings.emailAutomation
      : {};
  const parsed = emailAutomationSchema.safeParse({
    ...DEFAULT_EMAIL_AUTOMATION,
    ...stored,
  });
  return parsed.success ? parsed.data : DEFAULT_EMAIL_AUTOMATION;
}

/** Human label for the reminder lead time, e.g. "2 sata prije". */
export function reminderLeadLabel(minutes: number) {
  if (minutes < 60) return `${minutes} min prije`;
  const hours = minutes / 60;
  if (Number.isInteger(hours) && hours < 24) {
    if (hours === 1) return "1 sat prije";
    return `${hours} ${hours < 5 ? "sata" : "sati"} prije`;
  }
  const days = Math.round((minutes / (60 * 24)) * 10) / 10;
  return `${days} ${days === 1 ? "dan" : "dana"} prije`;
}
