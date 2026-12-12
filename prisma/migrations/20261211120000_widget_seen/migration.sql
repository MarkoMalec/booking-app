-- Whether the booking widget is installed, for "Sve postavke".
--
-- Nothing recorded the embed being used, so the settings overview could not
-- tell an owner whether the widget on their website works. The embed page now
-- stamps the time and the site it was loaded from, at most once a day.
-- Nullable: null simply means "not seen yet".
ALTER TABLE "BusinessSettings" ADD COLUMN "widgetSeenAt" TIMESTAMP(3);
ALTER TABLE "BusinessSettings" ADD COLUMN "widgetSeenOrigin" TEXT;
