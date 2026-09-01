import "server-only";

import type { NotificationKind } from "@prisma/client";
import {
  reportNotification,
  sendBookingCancelledNotification,
  sendBookingChangedNotification,
  sendBookingConfirmedNotification,
  sendBookingReminderNotification,
  type BookingEmailTarget,
  type NotificationOutcome,
} from "~/lib/email/notifications";
import { prisma } from "~/lib/prisma";
import {
  deleteNotificationFailure,
  stopAutoRetry,
} from "~/lib/notifications/failures";
import { isIgnoredFailureReason } from "~/lib/notifications/policy";

/**
 * Sending a recorded failure again.
 *
 * Retrying is deliberately nothing more than calling the same send a second
 * time: the send functions already resolve the booking, apply the owner's
 * automation rules and report themselves, so a success here removes the record
 * through exactly the path a first-time success would.
 */

const SENDERS: Partial<
  Record<
    NotificationKind,
    (target: BookingEmailTarget) => Promise<NotificationOutcome>
  >
> = {
  BOOKING_CONFIRMED: (target) => sendBookingConfirmedNotification(target),
  BOOKING_CHANGED: (target) => sendBookingChangedNotification(target),
  BOOKING_CANCELLED: (target) => sendBookingCancelledNotification(target),
  BOOKING_REMINDER: (target) => sendBookingReminderNotification(target),
};

type ReplayableFailure = {
  id: string;
  kind: NotificationKind;
  retryable: boolean;
  bookingId: string | null;
  appointmentId: string | null;
};

export type RetryResult =
  | { status: "SENT" }
  | { status: "FAILED"; reason: string; error?: string }
  /** Nothing to send any more, and the record has been dropped. */
  | { status: "OBSOLETE"; reason: string }
  | { status: "UNSUPPORTED" };

async function replay(failure: ReplayableFailure): Promise<RetryResult> {
  const send = SENDERS[failure.kind];
  const target: BookingEmailTarget | null = failure.bookingId
    ? { bookingId: failure.bookingId }
    : failure.appointmentId
      ? { appointmentId: failure.appointmentId }
      : null;
  if (!send || !target || !failure.retryable) {
    return { status: "UNSUPPORTED" };
  }

  const outcome = await reportNotification(send(target));
  if (outcome.sent) return { status: "SENT" };

  // The send is now intentionally not happening — the template was switched
  // off, the plan no longer allows it, the client has no address. There is
  // nothing left for staff to fix, so the record goes.
  if (isIgnoredFailureReason(outcome.reason)) {
    await deleteNotificationFailure(failure.id);
    return { status: "OBSOLETE", reason: outcome.reason };
  }

  // Unresolvable rather than undelivered: keep it in front of staff, but never
  // let the sweep spin on it.
  if (outcome.reason === "NOT_FOUND") {
    await stopAutoRetry(failure.id);
  }
  return {
    status: "FAILED",
    reason: outcome.reason,
    error: outcome.error,
  };
}

/** Staff pressed "Ponovi". Scoped so one business can never replay another's. */
export async function retryNotificationFailure(
  id: string,
  businessId: string,
  locationIds: string[],
): Promise<RetryResult | null> {
  const failure = await prisma.notificationFailure.findFirst({
    where: { id, businessId, locationId: { in: locationIds } },
    select: {
      id: true,
      kind: true,
      retryable: true,
      bookingId: true,
      appointmentId: true,
    },
  });
  return failure ? replay(failure) : null;
}

/**
 * The sweep. Each row is claimed by clearing its own `nextAttemptAt` before the
 * send, so overlapping runs cannot send the same message twice; a failed send
 * schedules the next attempt again from `attempts`, and a run that dies
 * mid-flight simply leaves the row for staff instead of retrying forever.
 */
export async function runDueNotificationRetries(limit = 50) {
  const now = new Date();
  const due = await prisma.notificationFailure.findMany({
    where: { retryable: true, nextAttemptAt: { lte: now } },
    orderBy: { nextAttemptAt: "asc" },
    take: limit,
    select: {
      id: true,
      kind: true,
      retryable: true,
      bookingId: true,
      appointmentId: true,
      nextAttemptAt: true,
    },
  });

  let sent = 0;
  let failed = 0;
  let dropped = 0;

  for (const failure of due) {
    const claim = await prisma.notificationFailure.updateMany({
      where: { id: failure.id, nextAttemptAt: failure.nextAttemptAt },
      data: { nextAttemptAt: null },
    });
    if (claim.count !== 1) continue;

    const result = await replay(failure);
    if (result.status === "SENT") sent += 1;
    else if (result.status === "OBSOLETE") dropped += 1;
    else failed += 1;
  }

  return { considered: due.length, sent, failed, dropped };
}
