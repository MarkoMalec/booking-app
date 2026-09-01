import "server-only";

import { prisma } from "~/lib/prisma";
import {
  isReplayable,
  nextAttemptAfter,
  targetKeyOf,
  type NotificationTarget,
} from "~/lib/notifications/policy";

/**
 * Storage for client notifications that never arrived.
 *
 * Only failures are written. A later success for the same message deletes its
 * row, so everything in the table is still unfixed and nothing has to sweep it
 * back into agreement with reality.
 */

export type NotificationRef = NotificationTarget & {
  businessId: string;
  locationId: string;
  recipient: string | null;
};

/**
 * Records one undelivered message, or bumps the row that is already there.
 *
 * Never throws: it runs on paths that have already gone wrong, and losing the
 * record must not also lose the booking.
 */
export async function recordNotificationFailure(
  ref: NotificationRef,
  reason: string,
  detail?: string,
) {
  const targetKey = targetKeyOf(ref);
  if (!targetKey) return;

  const identity = { businessId: ref.businessId, targetKey };
  const now = new Date();

  try {
    const existing = await prisma.notificationFailure.findUnique({
      where: { businessId_targetKey: identity },
      select: { attempts: true },
    });
    const attempts = (existing?.attempts ?? 0) + 1;
    const shared = {
      reason,
      detail: detail ?? null,
      recipient: ref.recipient,
      lastAttemptAt: now,
      retryable: isReplayable(ref),
      nextAttemptAt: nextAttemptAfter(ref, attempts),
      // A message that failed again is news again, however old the row is.
      seenAt: null,
    };

    await prisma.notificationFailure.upsert({
      where: { businessId_targetKey: identity },
      create: {
        ...shared,
        ...identity,
        locationId: ref.locationId,
        kind: ref.kind,
        bookingId: ref.bookingId ?? null,
        appointmentId: ref.appointmentId ?? null,
        waitlistEntryId: ref.waitlistEntryId ?? null,
        attempts,
      },
      update: { ...shared, attempts: { increment: 1 } },
    });
  } catch (error) {
    console.error("[notifications] failure could not be recorded", error);
  }
}

/**
 * Drops the record once the same message finally gets through.
 *
 * Runs after every successful automatic send, so it stays a single indexed
 * delete that usually matches nothing.
 */
export async function clearNotificationFailure(ref: NotificationRef) {
  const targetKey = targetKeyOf(ref);
  if (!targetKey) return;
  try {
    await prisma.notificationFailure.deleteMany({
      where: { businessId: ref.businessId, targetKey },
    });
  } catch (error) {
    console.error("[notifications] failure could not be cleared", error);
  }
}

export function deleteNotificationFailure(id: string) {
  return prisma.notificationFailure.deleteMany({ where: { id } });
}

/** Leaves the row visible to staff but takes it out of the sweep's reach. */
export function stopAutoRetry(id: string) {
  return prisma.notificationFailure.updateMany({
    where: { id },
    data: { nextAttemptAt: null },
  });
}

export function countUnseenNotificationFailures(
  businessId: string,
  locationIds: string[],
) {
  if (locationIds.length === 0) return Promise.resolve(0);
  return prisma.notificationFailure.count({
    where: { businessId, locationId: { in: locationIds }, seenAt: null },
  });
}

export function listNotificationFailures(
  businessId: string,
  locationIds: string[],
  take = 100,
) {
  if (locationIds.length === 0) return Promise.resolve([]);
  return prisma.notificationFailure.findMany({
    where: { businessId, locationId: { in: locationIds } },
    orderBy: { lastAttemptAt: "desc" },
    take,
    select: {
      id: true,
      kind: true,
      recipient: true,
      reason: true,
      detail: true,
      attempts: true,
      retryable: true,
      lastAttemptAt: true,
      nextAttemptAt: true,
      location: { select: { name: true } },
    },
  });
}

export function markNotificationFailuresSeen(
  businessId: string,
  locationIds: string[],
) {
  if (locationIds.length === 0) return Promise.resolve({ count: 0 });
  return prisma.notificationFailure.updateMany({
    where: { businessId, locationId: { in: locationIds }, seenAt: null },
    data: { seenAt: new Date() },
  });
}

/**
 * Forgets failures nothing has touched in months — the appointment they were
 * about has long since happened. Measured from the last attempt, so a message
 * that is still failing is never swept away underneath staff.
 */
export function pruneNotificationFailures(olderThanDays = 60) {
  const cutoff = new Date(Date.now() - olderThanDays * 24 * 60 * 60_000);
  return prisma.notificationFailure.deleteMany({
    where: { lastAttemptAt: { lt: cutoff } },
  });
}
