-- Location-owned shift templates and repeatable worker shift rules.
CREATE TYPE "ShiftRecurrenceKind" AS ENUM ('WEEKLY', 'DAILY');

CREATE TABLE "ShiftPreset" (
    "id" SERIAL NOT NULL,
    "businessId" TEXT NOT NULL,
    "locationId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "startsAt" TEXT NOT NULL,
    "endsAt" TEXT NOT NULL,
    "color" TEXT NOT NULL DEFAULT '#6366F1',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ShiftPreset_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "ShiftPreset_start_check" CHECK ("startsAt" ~ '^(?:[01][0-9]|2[0-3]):[0-5][0-9]$'),
    CONSTRAINT "ShiftPreset_end_check" CHECK ("endsAt" ~ '^(?:[01][0-9]|2[0-3]):[0-5][0-9]$'),
    CONSTRAINT "ShiftPreset_range_check" CHECK ("startsAt" < "endsAt"),
    CONSTRAINT "ShiftPreset_color_check" CHECK ("color" ~ '^#[0-9A-Fa-f]{6}$'),
    CONSTRAINT "ShiftPreset_name_check" CHECK (char_length(btrim("name")) BETWEEN 1 AND 80)
);

CREATE UNIQUE INDEX "ShiftPreset_locationId_name_key"
ON "ShiftPreset"("locationId", "name");
CREATE INDEX "ShiftPreset_businessId_locationId_isActive_sortOrder_idx"
ON "ShiftPreset"("businessId", "locationId", "isActive", "sortOrder");

ALTER TABLE "WorkerShift"
    ADD COLUMN "recurrenceKind" "ShiftRecurrenceKind" NOT NULL DEFAULT 'WEEKLY',
    ADD COLUMN "recurrenceInterval" INTEGER NOT NULL DEFAULT 1,
    ADD COLUMN "recurrenceAnchor" DATE,
    ADD COLUMN "shiftPresetId" INTEGER,
    ADD CONSTRAINT "WorkerShift_recurrence_interval_check"
        CHECK ("recurrenceInterval" BETWEEN 1 AND 365),
    ADD CONSTRAINT "WorkerShift_effective_range_check"
        CHECK ("effectiveTo" IS NULL OR "effectiveFrom" IS NULL OR "effectiveFrom" <= "effectiveTo"),
    ADD CONSTRAINT "WorkerShift_daily_anchor_check"
        CHECK ("recurrenceKind" <> 'DAILY' OR "recurrenceAnchor" IS NOT NULL);

CREATE INDEX "WorkerShift_businessId_locationId_effectiveFrom_effectiveTo_idx"
ON "WorkerShift"("businessId", "locationId", "effectiveFrom", "effectiveTo");
CREATE INDEX "WorkerShift_shiftPresetId_idx" ON "WorkerShift"("shiftPresetId");

ALTER TABLE "ShiftPreset" ADD CONSTRAINT "ShiftPreset_businessId_fkey"
FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ShiftPreset" ADD CONSTRAINT "ShiftPreset_locationId_businessId_fkey"
FOREIGN KEY ("locationId", "businessId") REFERENCES "Location"("id", "businessId") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "WorkerShift" ADD CONSTRAINT "WorkerShift_shiftPresetId_fkey"
FOREIGN KEY ("shiftPresetId") REFERENCES "ShiftPreset"("id") ON DELETE SET NULL ON UPDATE CASCADE;
