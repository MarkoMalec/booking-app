ALTER TABLE "BusinessSettings"
ADD COLUMN "bookingPrimaryColor" TEXT NOT NULL DEFAULT '#E5B585',
ADD COLUMN "bookingBackgroundColor" TEXT NOT NULL DEFAULT '#F7F5F2',
ADD COLUMN "bookingSurfaceColor" TEXT NOT NULL DEFAULT '#FFFFFF',
ADD COLUMN "bookingSummaryColor" TEXT NOT NULL DEFAULT '#F4F4FF',
ADD COLUMN "bookingTextColor" TEXT NOT NULL DEFAULT '#18181B',
ADD COLUMN "bookingCornerRadius" INTEGER NOT NULL DEFAULT 16,
ADD COLUMN "bookingFontFamily" TEXT NOT NULL DEFAULT 'POPPINS',
ADD COLUMN "bookingDensity" TEXT NOT NULL DEFAULT 'COMFORTABLE',
ADD COLUMN "bookingShowLocationContact" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN "bookingShowWorkerImages" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN "bookingCardShadow" BOOLEAN NOT NULL DEFAULT true;

ALTER TABLE "BusinessSettings"
ADD CONSTRAINT "BusinessSettings_bookingCornerRadius_check"
CHECK ("bookingCornerRadius" BETWEEN 0 AND 32),
ADD CONSTRAINT "BusinessSettings_bookingFontFamily_check"
CHECK ("bookingFontFamily" IN ('POPPINS', 'SYSTEM', 'SERIF')),
ADD CONSTRAINT "BusinessSettings_bookingDensity_check"
CHECK ("bookingDensity" IN ('COMFORTABLE', 'COMPACT')),
ADD CONSTRAINT "BusinessSettings_bookingPrimaryColor_check"
CHECK ("bookingPrimaryColor" ~ '^#[0-9A-Fa-f]{6}$'),
ADD CONSTRAINT "BusinessSettings_bookingBackgroundColor_check"
CHECK ("bookingBackgroundColor" ~ '^#[0-9A-Fa-f]{6}$'),
ADD CONSTRAINT "BusinessSettings_bookingSurfaceColor_check"
CHECK ("bookingSurfaceColor" ~ '^#[0-9A-Fa-f]{6}$'),
ADD CONSTRAINT "BusinessSettings_bookingSummaryColor_check"
CHECK ("bookingSummaryColor" ~ '^#[0-9A-Fa-f]{6}$'),
ADD CONSTRAINT "BusinessSettings_bookingTextColor_check"
CHECK ("bookingTextColor" ~ '^#[0-9A-Fa-f]{6}$');
