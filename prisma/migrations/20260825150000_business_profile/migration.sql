ALTER TABLE "BusinessSettings"
    ADD COLUMN "businessName" TEXT NOT NULL DEFAULT 'Moj salon',
    ADD COLUMN "businessType" TEXT NOT NULL DEFAULT 'BEAUTY_SALON',
    ADD COLUMN "contactEmail" TEXT,
    ADD COLUMN "contactPhone" TEXT,
    ADD COLUMN "address" TEXT,
    ADD COLUMN "currency" TEXT NOT NULL DEFAULT 'EUR';
