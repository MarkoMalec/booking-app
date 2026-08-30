-- Owner-configurable automatic e-mail rules (confirmation, reminder lead time,
-- and the default state of the "notify client" option on cancellation).
ALTER TABLE "BusinessSettings"
ADD COLUMN "emailAutomation" JSONB;

ALTER TABLE "BusinessSettings"
ADD CONSTRAINT "BusinessSettings_emailAutomation_check"
CHECK ("emailAutomation" IS NULL OR jsonb_typeof("emailAutomation") = 'object');

-- Reminder de-duplication marker. Bookings own the marker for public bookings;
-- staff-created appointments have no booking row and keep their own.
ALTER TABLE "Booking" ADD COLUMN "reminderSentAt" TIMESTAMPTZ(3);
ALTER TABLE "Appointment" ADD COLUMN "reminderSentAt" TIMESTAMPTZ(3);

-- Supports the reminder sweep: due, not yet reminded, still active.
CREATE INDEX "Booking_reminder_due_idx"
ON "Booking" ("startTime")
WHERE "reminderSentAt" IS NULL;

CREATE INDEX "Appointment_reminder_due_idx"
ON "Appointment" ("startTime")
WHERE "reminderSentAt" IS NULL AND "bookingId" IS NULL;
