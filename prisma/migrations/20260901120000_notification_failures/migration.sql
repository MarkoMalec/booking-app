-- Undelivered client notifications.
--
-- Sending an e-mail once is not enough: the automatic sends (booking
-- confirmations, the nightly reminder sweep, waiting-list offers) all happen in
-- `after()` or in cron, with nobody watching. Until now a hard delivery failure
-- reached a `console.warn` and nothing else, so a client who was never told
-- about their appointment stayed untold until they turned up -- or did not.
--
-- The table stores failures ONLY. A later success for the same message deletes
-- its row, so "every row in here still needs attention" is true by construction
-- and no reconciliation sweep has to keep it honest. Successful sends -- the
-- overwhelming majority -- write nothing at all.
--
-- `targetKey` is `kind` + the id of what the message was about, unique per
-- business. Repeated failures for the same message therefore UPDATE one row and
-- bump `attempts`, which is what stops a provider outage from inserting a row
-- per attempt across every business at once.
--
-- `nextAttemptAt` marks the rows the 5-minute sweep may replay on its own. It
-- stays NULL for the two kinds nothing should retry blindly: BOOKING_REMINDER,
-- which the nightly sweep already retries by clearing `reminderSentAt`, and the
-- WAITLIST_* kinds, whose self-service links exist only as a hash and cannot be
-- re-sent without minting a new token.
--
-- `retryable` is narrower still: it marks the rows nothing may replay from
-- stored data at all, not even a staff member pressing a button. A change
-- e-mail describing an appointment the staff member typed by hand is the case
-- that matters -- replaying it would read the database instead and tell the
-- client the very time the message existed to correct.

CREATE TYPE "NotificationKind" AS ENUM (
    'BOOKING_CONFIRMED',
    'BOOKING_CHANGED',
    'BOOKING_CANCELLED',
    'BOOKING_REMINDER',
    'WAITLIST_JOINED',
    'WAITLIST_OFFER',
    'WAITLIST_CLOSED'
);

CREATE TABLE "NotificationFailure" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "locationId" TEXT NOT NULL,
    "kind" "NotificationKind" NOT NULL,
    "targetKey" TEXT NOT NULL,
    "bookingId" TEXT,
    "appointmentId" TEXT,
    "waitlistEntryId" TEXT,
    "recipient" TEXT,
    "reason" TEXT NOT NULL,
    "detail" TEXT,
    "attempts" INTEGER NOT NULL DEFAULT 1,
    "retryable" BOOLEAN NOT NULL DEFAULT true,
    "lastAttemptAt" TIMESTAMPTZ(3) NOT NULL,
    "nextAttemptAt" TIMESTAMPTZ(3),
    "seenAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "NotificationFailure_pkey" PRIMARY KEY ("id")
);

-- The upsert key: one row per undelivered message, per business.
CREATE UNIQUE INDEX "NotificationFailure_businessId_targetKey_key" ON "NotificationFailure"("businessId", "targetKey");
-- Both staff-facing reads: the sidebar count and the list, most recently
-- failed first. Retention reads the same column, so a message that is still
-- failing is never pruned out from under staff.
CREATE INDEX "NotificationFailure_businessId_lastAttemptAt_idx" ON "NotificationFailure"("businessId", "lastAttemptAt");
-- The retry sweep, which scans across every business at once.
CREATE INDEX "NotificationFailure_nextAttemptAt_idx" ON "NotificationFailure"("nextAttemptAt");
-- Supporting the cascades below; without these every booking delete would have
-- to sequentially scan this table.
CREATE INDEX "NotificationFailure_bookingId_idx" ON "NotificationFailure"("bookingId");
CREATE INDEX "NotificationFailure_appointmentId_idx" ON "NotificationFailure"("appointmentId");
CREATE INDEX "NotificationFailure_waitlistEntryId_idx" ON "NotificationFailure"("waitlistEntryId");

-- Every reference cascades: a failure about something that no longer exists is
-- not a failure anyone can act on, so it must not outlive its subject.
ALTER TABLE "NotificationFailure" ADD CONSTRAINT "NotificationFailure_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "NotificationFailure" ADD CONSTRAINT "NotificationFailure_locationId_businessId_fkey" FOREIGN KEY ("locationId", "businessId") REFERENCES "Location"("id", "businessId") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "NotificationFailure" ADD CONSTRAINT "NotificationFailure_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "NotificationFailure" ADD CONSTRAINT "NotificationFailure_appointmentId_fkey" FOREIGN KEY ("appointmentId") REFERENCES "Appointment"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "NotificationFailure" ADD CONSTRAINT "NotificationFailure_waitlistEntryId_fkey" FOREIGN KEY ("waitlistEntryId") REFERENCES "WaitlistEntry"("id") ON DELETE CASCADE ON UPDATE CASCADE;
