import type { BookingEmailData } from "~/emails/types";
import type { EmailTemplateType } from "~/lib/email/design";
import {
  buildBookingEmailData,
  type BookingEmailContext,
} from "~/lib/email/bookingEmailData";
import { loadEmailSettings, sendBookingEmail } from "~/lib/email/send";
import {
  buildWaitlistEmailData,
  type WaitlistEmailTarget,
} from "~/lib/email/waitlistEmailData";

/**
 * One entry point per booking e-mail. Every function resolves the booking,
 * applies the owner's automation rules and sends — without ever throwing, so a
 * failed e-mail can never fail the booking action that triggered it.
 */

export type BookingEmailTarget =
  | { bookingId: string }
  | { appointmentId: string };

export type NotificationOutcome =
  | { sent: true; id: string | null }
  | {
      sent: false;
      reason:
        | "DISABLED"
        | "NO_RECIPIENT"
        | "NOT_FOUND"
        | "NOT_CONFIGURED"
        | "PLAN_RESTRICTED"
        | "SEND_FAILED";
      error?: string;
    };

async function dispatch(
  type: EmailTemplateType,
  target: BookingEmailTarget,
  {
    isEnabled,
    decorate,
  }: {
    isEnabled?: (
      automation: Awaited<ReturnType<typeof loadEmailSettings>>["automation"],
    ) => boolean;
    decorate?: (data: BookingEmailData) => BookingEmailData;
  } = {},
): Promise<NotificationOutcome> {
  let context: BookingEmailContext | null;
  try {
    context = await buildBookingEmailData(target);
  } catch (error) {
    return {
      sent: false,
      reason: "NOT_FOUND",
      error: error instanceof Error ? error.message : undefined,
    };
  }
  if (!context) return { sent: false, reason: "NOT_FOUND" };
  if (!context.recipientEmail) return { sent: false, reason: "NO_RECIPIENT" };

  const settings = await loadEmailSettings(context.businessId);
  if (isEnabled && !isEnabled(settings.automation)) {
    return { sent: false, reason: "DISABLED" };
  }

  const result = await sendBookingEmail({
    businessId: context.businessId,
    type,
    to: context.recipientEmail,
    data: decorate ? decorate(context.data) : context.data,
    settings: settings.templates,
  });
  return result.ok
    ? { sent: true, id: result.id }
    : { sent: false, reason: result.reason, error: result.error };
}

/** Automatic: a booking was created. Governed by `sendBookingConfirmed`. */
export function sendBookingConfirmedNotification(target: BookingEmailTarget) {
  return dispatch("BOOKING_CONFIRMED", target, {
    isEnabled: (automation) => automation.sendBookingConfirmed,
  });
}

/** Automatic: the reminder sweep. Governed by `sendBookingReminder`. */
export function sendBookingReminderNotification(target: BookingEmailTarget) {
  return dispatch("BOOKING_REMINDER", target, {
    isEnabled: (automation) => automation.sendBookingReminder,
  });
}

/** Explicit: staff ticked "notify client" while cancelling. */
export function sendBookingCancelledNotification(
  target: BookingEmailTarget,
  options: { reason?: string | null } = {},
) {
  return dispatch("BOOKING_CANCELLED", target, {
    decorate: (data) => ({
      ...data,
      cancellationReason: options.reason?.trim() ?? null,
    }),
  });
}

/**
 * Explicit only: staff pressed "notify client about the change". `previous`
 * renders the old window next to the new one; `override` replaces what the
 * e-mail states when staff describe the new appointment by hand.
 */
export function sendBookingChangedNotification(
  target: BookingEmailTarget,
  options: {
    previous?: { startTime: string; endTime: string } | null;
    override?: Partial<BookingEmailData["booking"]> | null;
  } = {},
) {
  return dispatch("BOOKING_CHANGED", target, {
    decorate: (data) => ({
      ...data,
      previous: options.previous ?? null,
      booking: { ...data.booking, ...(options.override ?? {}) },
    }),
  });
}

/** Fire-and-forget wrapper for `after()` callbacks in route handlers. */
export function reportNotification(
  label: string,
  outcome: Promise<NotificationOutcome>,
) {
  return outcome.then((result) => {
    // PLAN_RESTRICTED is expected on a demo business, not a fault.
    if (
      !result.sent &&
      result.reason !== "DISABLED" &&
      result.reason !== "PLAN_RESTRICTED"
    ) {
      console.warn(`[email] ${label} not sent: ${result.reason}`, result.error);
    }
    return result;
  });
}

/* ------------------------------------------------------------------ *
 * Waiting list
 * ------------------------------------------------------------------ */

async function dispatchWaitlist(
  type: EmailTemplateType,
  target: WaitlistEmailTarget,
  options: {
    tokens?: { manageToken?: string; offerToken?: string };
    isEnabled?: (
      automation: Awaited<ReturnType<typeof loadEmailSettings>>["automation"],
    ) => boolean;
    decorate?: (data: BookingEmailData) => BookingEmailData;
  } = {},
): Promise<NotificationOutcome> {
  let context: Awaited<ReturnType<typeof buildWaitlistEmailData>>;
  try {
    context = await buildWaitlistEmailData(target, options.tokens ?? {});
  } catch (error) {
    return {
      sent: false,
      reason: "NOT_FOUND",
      error: error instanceof Error ? error.message : undefined,
    };
  }
  if (!context) return { sent: false, reason: "NOT_FOUND" };
  if (!context.recipientEmail) return { sent: false, reason: "NO_RECIPIENT" };

  const settings = await loadEmailSettings(context.businessId);
  if (options.isEnabled && !options.isEnabled(settings.automation)) {
    return { sent: false, reason: "DISABLED" };
  }

  const result = await sendBookingEmail({
    businessId: context.businessId,
    type,
    to: context.recipientEmail,
    data: options.decorate ? options.decorate(context.data) : context.data,
    settings: settings.templates,
  });
  return result.ok
    ? { sent: true, id: result.id }
    : { sent: false, reason: result.reason, error: result.error };
}

/** Automatic: a client joined the list. Governed by `sendWaitlistJoined`. */
export function sendWaitlistJoinedNotification(
  entryId: string,
  manageToken: string,
) {
  return dispatchWaitlist(
    "WAITLIST_JOINED",
    { entryId },
    {
      tokens: { manageToken },
      isEnabled: (automation) => automation.sendWaitlistJoined,
    },
  );
}

/**
 * The offer itself. Never suppressed by an automation flag: whether offers go
 * out at all is the location's waiting-list mode, and an offer nobody is told
 * about would leave the slot held for a client who never heard of it.
 */
export function sendWaitlistOfferNotification(
  offerId: string,
  offerToken: string,
) {
  return dispatchWaitlist("WAITLIST_OFFER", { offerId }, {
    tokens: { offerToken },
  });
}

/** Courtesy closure. Governed by `sendWaitlistClosed`. */
export function sendWaitlistClosedNotification(
  entryId: string,
  reason?: string | null,
) {
  return dispatchWaitlist(
    "WAITLIST_CLOSED",
    { entryId },
    {
      isEnabled: (automation) => automation.sendWaitlistClosed,
      decorate: (data) =>
        reason
          ? {
              ...data,
              waitlist: data.waitlist
                ? { ...data.waitlist, closedReason: reason }
                : data.waitlist,
            }
          : data,
    },
  );
}
