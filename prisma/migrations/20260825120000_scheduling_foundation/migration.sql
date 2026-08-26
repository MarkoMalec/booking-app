-- Scheduling settings and first-class staff constraints.
CREATE TABLE "BusinessSettings" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "timezone" TEXT NOT NULL DEFAULT 'Europe/Zagreb',
    "bookingHorizonDays" INTEGER NOT NULL DEFAULT 14,
    "minimumLeadMinutes" INTEGER NOT NULL DEFAULT 60,
    "slotIntervalMinutes" INTEGER NOT NULL DEFAULT 15,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "BusinessSettings_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "BusinessSettings_singleton_check" CHECK ("id" = 1),
    CONSTRAINT "BusinessSettings_horizon_check" CHECK ("bookingHorizonDays" BETWEEN 1 AND 365),
    CONSTRAINT "BusinessSettings_lead_check" CHECK ("minimumLeadMinutes" BETWEEN 0 AND 10080),
    CONSTRAINT "BusinessSettings_interval_check" CHECK ("slotIntervalMinutes" BETWEEN 5 AND 120)
);

CREATE TABLE "BusinessOpeningHour" (
    "id" SERIAL NOT NULL,
    "businessSettingsId" INTEGER NOT NULL,
    "dayOfWeek" INTEGER NOT NULL,
    "opensAt" TEXT NOT NULL,
    "closesAt" TEXT NOT NULL,
    "isClosed" BOOLEAN NOT NULL DEFAULT false,
    CONSTRAINT "BusinessOpeningHour_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "BusinessOpeningHour_weekday_check" CHECK ("dayOfWeek" BETWEEN 0 AND 6),
    CONSTRAINT "BusinessOpeningHour_open_check" CHECK ("opensAt" ~ '^(?:[01][0-9]|2[0-3]):[0-5][0-9]$'),
    CONSTRAINT "BusinessOpeningHour_close_check" CHECK ("closesAt" ~ '^(?:[01][0-9]|2[0-3]):[0-5][0-9]$'),
    CONSTRAINT "BusinessOpeningHour_range_check" CHECK ("isClosed" OR "opensAt" < "closesAt")
);

CREATE TABLE "BusinessClosure" (
    "id" SERIAL NOT NULL,
    "businessSettingsId" INTEGER NOT NULL,
    "startsAt" TIMESTAMPTZ(3) NOT NULL,
    "endsAt" TIMESTAMPTZ(3) NOT NULL,
    "reason" TEXT,
    CONSTRAINT "BusinessClosure_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "BusinessClosure_range_check" CHECK ("startsAt" < "endsAt")
);

CREATE TABLE "WorkerShift" (
    "id" SERIAL NOT NULL,
    "workerId" INTEGER NOT NULL,
    "dayOfWeek" INTEGER NOT NULL,
    "startsAt" TEXT NOT NULL,
    "endsAt" TEXT NOT NULL,
    CONSTRAINT "WorkerShift_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "WorkerShift_weekday_check" CHECK ("dayOfWeek" BETWEEN 0 AND 6),
    CONSTRAINT "WorkerShift_start_check" CHECK ("startsAt" ~ '^(?:[01][0-9]|2[0-3]):[0-5][0-9]$'),
    CONSTRAINT "WorkerShift_end_check" CHECK ("endsAt" ~ '^(?:[01][0-9]|2[0-3]):[0-5][0-9]$'),
    CONSTRAINT "WorkerShift_range_check" CHECK ("startsAt" < "endsAt")
);

CREATE TABLE "WorkerBreak" (
    "id" SERIAL NOT NULL,
    "workerId" INTEGER NOT NULL,
    "dayOfWeek" INTEGER NOT NULL,
    "startsAt" TEXT NOT NULL,
    "endsAt" TEXT NOT NULL,
    "label" TEXT,
    CONSTRAINT "WorkerBreak_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "WorkerBreak_weekday_check" CHECK ("dayOfWeek" BETWEEN 0 AND 6),
    CONSTRAINT "WorkerBreak_start_check" CHECK ("startsAt" ~ '^(?:[01][0-9]|2[0-3]):[0-5][0-9]$'),
    CONSTRAINT "WorkerBreak_end_check" CHECK ("endsAt" ~ '^(?:[01][0-9]|2[0-3]):[0-5][0-9]$'),
    CONSTRAINT "WorkerBreak_range_check" CHECK ("startsAt" < "endsAt")
);

CREATE TYPE "WorkerScheduleExceptionType" AS ENUM ('VACATION', 'SICKNESS', 'TIME_OFF', 'TRAINING');

CREATE TABLE "WorkerScheduleException" (
    "id" SERIAL NOT NULL,
    "workerId" INTEGER NOT NULL,
    "type" "WorkerScheduleExceptionType" NOT NULL,
    "startsAt" TIMESTAMPTZ(3) NOT NULL,
    "endsAt" TIMESTAMPTZ(3) NOT NULL,
    "reason" TEXT,
    CONSTRAINT "WorkerScheduleException_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "WorkerScheduleException_range_check" CHECK ("startsAt" < "endsAt")
);

INSERT INTO "BusinessSettings" ("id", "timezone", "bookingHorizonDays", "minimumLeadMinutes", "slotIntervalMinutes")
VALUES (1, 'Europe/Zagreb', 14, 60, 15);

INSERT INTO "BusinessOpeningHour" ("businessSettingsId", "dayOfWeek", "opensAt", "closesAt", "isClosed")
VALUES
    (1, 0, '09:00', '17:00', true),
    (1, 1, '09:00', '17:00', false),
    (1, 2, '09:00', '17:00', false),
    (1, 3, '09:00', '17:00', false),
    (1, 4, '09:00', '17:00', false),
    (1, 5, '09:00', '17:00', false),
    (1, 6, '09:00', '17:00', false);

-- Preserve any configured legacy recurring availability in the new wall-clock model.
INSERT INTO "WorkerShift" ("workerId", "dayOfWeek", "startsAt", "endsAt")
SELECT
    availability."workerId",
    weekday,
    to_char(availability."startTime", 'HH24:MI'),
    to_char(availability."endTime", 'HH24:MI')
FROM "WorkerAvailability" AS availability
CROSS JOIN LATERAL unnest(availability."daysOfWeek") AS weekday
WHERE availability."startTime" IS NOT NULL
  AND availability."endTime" IS NOT NULL
  AND availability."startTime" < availability."endTime";

CREATE UNIQUE INDEX "BusinessOpeningHour_businessSettingsId_dayOfWeek_key"
ON "BusinessOpeningHour"("businessSettingsId", "dayOfWeek");
CREATE INDEX "BusinessClosure_startsAt_endsAt_idx" ON "BusinessClosure"("startsAt", "endsAt");
CREATE INDEX "WorkerShift_workerId_dayOfWeek_idx" ON "WorkerShift"("workerId", "dayOfWeek");
CREATE INDEX "WorkerBreak_workerId_dayOfWeek_idx" ON "WorkerBreak"("workerId", "dayOfWeek");
CREATE INDEX "WorkerScheduleException_workerId_startsAt_endsAt_idx"
ON "WorkerScheduleException"("workerId", "startsAt", "endsAt");

ALTER TABLE "BusinessOpeningHour" ADD CONSTRAINT "BusinessOpeningHour_businessSettingsId_fkey"
FOREIGN KEY ("businessSettingsId") REFERENCES "BusinessSettings"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "BusinessClosure" ADD CONSTRAINT "BusinessClosure_businessSettingsId_fkey"
FOREIGN KEY ("businessSettingsId") REFERENCES "BusinessSettings"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "WorkerShift" ADD CONSTRAINT "WorkerShift_workerId_fkey"
FOREIGN KEY ("workerId") REFERENCES "Worker"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "WorkerBreak" ADD CONSTRAINT "WorkerBreak_workerId_fkey"
FOREIGN KEY ("workerId") REFERENCES "Worker"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "WorkerScheduleException" ADD CONSTRAINT "WorkerScheduleException_workerId_fkey"
FOREIGN KEY ("workerId") REFERENCES "Worker"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Normalize the existing free-form status before replacing it with a constrained enum.
UPDATE "Appointment"
SET "status" = CASE
    WHEN "status" IN ('pending', 'confirmed', 'checked_in', 'in_progress', 'completed',
                      'cancelled_client', 'cancelled_salon', 'no_show') THEN "status"
    WHEN "status" = 'cancelled' THEN 'cancelled_salon'
    ELSE 'pending'
END;

CREATE TYPE "AppointmentStatus" AS ENUM (
    'pending', 'confirmed', 'checked_in', 'in_progress', 'completed',
    'cancelled_client', 'cancelled_salon', 'no_show'
);

ALTER TABLE "Appointment"
    ALTER COLUMN "status" DROP DEFAULT,
    ALTER COLUMN "status" TYPE "AppointmentStatus" USING ("status"::"AppointmentStatus"),
    ALTER COLUMN "status" SET DEFAULT 'pending',
    ADD COLUMN "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ADD COLUMN "email" TEXT,
    ADD CONSTRAINT "Appointment_time_range_check" CHECK ("startTime" < "endTime");

CREATE INDEX "Appointment_workerId_startTime_endTime_idx"
ON "Appointment"("workerId", "startTime", "endTime");
CREATE INDEX "Appointment_status_startTime_idx" ON "Appointment"("status", "startTime");

-- Serialize overlapping writes per worker and reject conflicts at the database boundary.
-- A trigger is used instead of an exclusion constraint so existing legacy overlaps do not
-- prevent the migration from being deployed.
CREATE OR REPLACE FUNCTION prevent_blocking_appointment_overlap()
RETURNS trigger AS $$
BEGIN
    IF NEW."status" IN ('pending', 'confirmed', 'checked_in', 'in_progress') THEN
        PERFORM pg_advisory_xact_lock(20260825, NEW."workerId");

        IF EXISTS (
            SELECT 1
            FROM "Appointment" existing
            WHERE existing."workerId" = NEW."workerId"
              AND existing."id" <> NEW."id"
              AND existing."status" IN ('pending', 'confirmed', 'checked_in', 'in_progress')
              AND existing."startTime" < NEW."endTime"
              AND existing."endTime" > NEW."startTime"
        ) THEN
            RAISE EXCEPTION 'appointment overlaps a blocking appointment'
                USING ERRCODE = '23P01';
        END IF;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "Appointment_prevent_overlap"
BEFORE INSERT OR UPDATE OF "workerId", "startTime", "endTime", "status"
ON "Appointment"
FOR EACH ROW EXECUTE FUNCTION prevent_blocking_appointment_overlap();
