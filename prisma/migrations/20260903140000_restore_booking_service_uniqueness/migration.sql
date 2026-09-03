-- Put back the guard dropped by 20260903120000_drop_booking_service_uniqueness.
--
-- Retiring a service is an archive, not a merge: no appointment ever changes
-- its `serviceId`, so a booking can never come to hold the same service twice.
-- That makes this index a truthful backstop again for the rule the booking
-- request contract already enforces -- a client cannot pick one service twice
-- in a single booking.
CREATE UNIQUE INDEX IF NOT EXISTS "Appointment_bookingId_serviceId_key"
ON "Appointment"("bookingId", "serviceId");
