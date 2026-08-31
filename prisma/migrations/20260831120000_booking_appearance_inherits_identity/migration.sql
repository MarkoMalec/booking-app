-- Booking-form colours inherit from the brand identity.
--
-- "Izgled booking forme" used to hold six colours of its own, seeded with the
-- product's stock palette. That meant a business could fill in "Identitet" and
-- still get a booking form in someone else's colours, because the booking
-- columns always held a value.
--
-- The columns become nullable overrides instead: NULL reads as "use the colour
-- derived from Identitet", and a value means the owner deliberately set that
-- one field on /postavke/booking. Existing rows keep their values, so every
-- business that is live today keeps exactly the form it has; only newly
-- created settings start out inheriting.
ALTER TABLE "BusinessSettings"
  ALTER COLUMN "bookingPrimaryColor" DROP NOT NULL,
  ALTER COLUMN "bookingPrimaryColor" DROP DEFAULT,
  ALTER COLUMN "bookingBackgroundColor" DROP NOT NULL,
  ALTER COLUMN "bookingBackgroundColor" DROP DEFAULT,
  ALTER COLUMN "bookingSurfaceColor" DROP NOT NULL,
  ALTER COLUMN "bookingSurfaceColor" DROP DEFAULT,
  ALTER COLUMN "bookingBorderColor" DROP NOT NULL,
  ALTER COLUMN "bookingBorderColor" DROP DEFAULT,
  ALTER COLUMN "bookingSummaryColor" DROP NOT NULL,
  ALTER COLUMN "bookingSummaryColor" DROP DEFAULT,
  ALTER COLUMN "bookingTextColor" DROP NOT NULL,
  ALTER COLUMN "bookingTextColor" DROP DEFAULT;
