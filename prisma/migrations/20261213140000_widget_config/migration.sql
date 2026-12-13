-- Booking widget display settings (mode, button, position per screen size).
--
-- The snippet used to carry every option as data-* attributes, so changing the
-- button meant re-pasting code on the website. The loader now fetches these
-- from the app by business slug. NULL means the defaults in
-- `lib/public-booking/widgetConfig`.
ALTER TABLE "BusinessSettings" ADD COLUMN "widgetConfig" JSONB;
