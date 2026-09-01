import type { BookingEmailData } from "~/emails/types";
import type { EmailTemplateType } from "~/lib/email/design";
import {
  buildBookingEmailData,
  type BookingEmailContext,
} from "~/lib/email/bookingEmailData";
import { loadEmailSettings, sendBookingEmail } from "~/lib/email/send";
import {
  clearNotificationFailure,
  recordNotificationFailure,
  type NotificationRef,
} from "~/lib/notifications/failures";
import { isIgnoredFailureReason } from "~/lib/notifications/policy";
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
  { bookingId: string } | { appointmentId: string };

/**
 * `ref` identifies the client and the message, and is what lets a failure be
 * recorded and a later success wipe that record. It is null only when the
 * booking could not be resolved at all, which leaves nothing to record against.
 */
export type NotificationOutcome =
  | { sent: true; id: string | null; ref: NotificationRef | null }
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
      ref: NotificationRef | null;
    };

async function dispatch(
  type: EmailTemplateType,
  target: BookingEmailTarget,
  {
    isEnabled,
    decorate,
    retryable,
  }: {
    isEnabled?: (
      automation: Awaited<ReturnType<typeof loadEmailSettings>>["automation"],
    ) => boolean;
    decorate?: (data: BookingEmailData) => BookingEmailData;
    /** False when the message cannot be rebuilt from what is stored. */
    retryable?: boolean;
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
      ref: null,
    };
  }
  if (!context) return { sent: false, reason: "NOT_FOUND", ref: null };

  const ref: NotificationRef = {
    kind: type,
    businessId: context.businessId,
    locationId: context.locationId,
    recipient: context.recipientEmail,
    bookingId: "bookingId" in target ? target.bookingId : null,
    appointmentId: "appointmentId" in target ? target.appointmentId : null,
    retryable,
  };

  if (!context.recipientEmail) {
    return { sent: false, reason: "NO_RECIPIENT", ref };
  }

  const settings = await loadEmailSettings(context.businessId);
  if (isEnabled && !isEnabled(settings.automation)) {
    return { sent: false, reason: "DISABLED", ref };
  }

  const result = await sendBookingEmail({
    businessId: context.businessId,
    type,
    to: context.recipientEmail,
    data: decorate ? decorate(context.data) : context.data,
    settings: settings.templates,
  });
  return result.ok
    ? { sent: true, id: result.id, ref }
    : { sent: false, reason: result.reason, error: result.error, ref };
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
    // An override describes an appointment that is not in the database yet.
    // Rebuilding this e-mail later would read the database and state the very
    // time the message existed to correct, so nothing may replay it.
    retryable: !options.override,
    decorate: (data) => ({
      ...data,
      previous: options.previous ?? null,
      booking: { ...data.booking, ...(options.override ?? {}) },
    }),
  });
}

/**
 * What every unattended send goes through: `after()` callbacks, the cron
 * sweeps, and the staff endpoints whose result the task centre shows.
 *
 * A real delivery failure leaves a record staff can find and retry; the same
 * message getting through later removes it again. Reasons that describe a rule
 * doing its job — a disabled template, a demo plan, a client with no e-mail
 * address — are neither logged nor recorded.
 */
export function reportNotification(outcome: Promise<NotificationOutcome>) {
  return outcome.then(async (result) => {
    if (result.sent) {
      if (result.ref) await clearNotificationFailure(result.ref);
      return result;
    }
    if (isIgnoredFailureReason(result.reason)) return result;

    console.warn(
      `[email] ${result.ref?.kind ?? "notification"} not sent: ${result.reason}`,
      result.error,
    );
    if (result.ref) {
      await recordNotificationFailure(result.ref, result.reason, result.error);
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
      ref: null,
    };
  }
  if (!context) return { sent: false, reason: "NOT_FOUND", ref: null };

  const ref: NotificationRef = {
    kind: type,
    businessId: context.businessId,
    locationId: context.locationId,
    recipient: context.recipientEmail,
    waitlistEntryId: context.waitlistEntryId,
  };

  if (!context.recipientEmail) {
    return { sent: false, reason: "NO_RECIPIENT", ref };
  }

  const settings = await loadEmailSettings(context.businessId);
  if (options.isEnabled && !options.isEnabled(settings.automation)) {
    return { sent: false, reason: "DISABLED", ref };
  }

  const result = await sendBookingEmail({
    businessId: context.businessId,
    type,
    to: context.recipientEmail,
    data: options.decorate ? options.decorate(context.data) : context.data,
    settings: settings.templates,
  });
  return result.ok
    ? { sent: true, id: result.id, ref }
    : { sent: false, reason: result.reason, error: result.error, ref };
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
  return dispatchWaitlist(
    "WAITLIST_OFFER",
    { offerId },
    {
      tokens: { offerToken },
    },
  );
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
