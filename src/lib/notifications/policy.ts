import type { NotificationKind } from "@prisma/client";

/**
 * What may be recorded, what may be sent again, and when.
 *
 * Kept free of the database so the rules can be read — and tested — in one
 * place, without a booking or a mail provider in sight.
 */

export type NotificationTarget = {
  kind: NotificationKind;
  bookingId?: string | null;
  appointmentId?: string | null;
  waitlistEntryId?: string | null;
  /**
   * False when the message cannot be rebuilt from stored data — a change
   * e-mail describing an appointment the staff member typed by hand would
   * otherwise be replayed as whatever the database says instead.
   */
  retryable?: boolean;
};

/** Reasons that describe a rule working, not a delivery that went wrong. */
const IGNORED_REASONS = new Set(["DISABLED", "PLAN_RESTRICTED", "NO_RECIPIENT"]);

/**
 * Kinds the sweep may replay unattended.
 *
 * BOOKING_REMINDER is missing on purpose: the nightly sweep already retries it
 * by clearing `reminderSentAt`, and a second retry path would send twice.
 */
const AUTO_RETRY_KINDS = new Set<NotificationKind>([
  "BOOKING_CONFIRMED",
  "BOOKING_CHANGED",
  "BOOKING_CANCELLED",
]);

/** Their self-service links exist only as a hash; a resend needs a new token. */
const WAITLIST_KINDS = new Set<NotificationKind>([
  "WAITLIST_JOINED",
  "WAITLIST_OFFER",
  "WAITLIST_CLOSED",
]);

const RETRY_DELAYS_MINUTES = [2, 10, 60, 360];

export function isIgnoredFailureReason(reason: string) {
  return IGNORED_REASONS.has(reason);
}

/** Whether anything — sweep or staff — may send this again from what is stored. */
export function isReplayable(target: NotificationTarget) {
  return (target.retryable ?? true) && !WAITLIST_KINDS.has(target.kind);
}

/** Null once the backoff is exhausted: from then on only staff retry it. */
export function nextAttemptAfter(
  target: NotificationTarget,
  attempts: number,
  now = Date.now(),
) {
  if (!isReplayable(target) || !AUTO_RETRY_KINDS.has(target.kind)) return null;
  const minutes = RETRY_DELAYS_MINUTES[attempts - 1];
  return minutes === undefined ? null : new Date(now + minutes * 60_000);
}

/** One key per undelivered message, so retries update a row instead of adding one. */
export function targetKeyOf(target: NotificationTarget) {
  const id =
    target.bookingId ?? target.appointmentId ?? target.waitlistEntryId;
  return id ? `${target.kind}:${id}` : null;
}
