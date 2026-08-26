ALTER TABLE "BusinessSettings"
ADD COLUMN "bookingBorderColor" TEXT NOT NULL DEFAULT '#E4E4E7';

ALTER TABLE "BusinessSettings"
ADD CONSTRAINT "BusinessSettings_bookingBorderColor_check"
CHECK ("bookingBorderColor" ~ '^#[0-9A-Fa-f]{6}$');
