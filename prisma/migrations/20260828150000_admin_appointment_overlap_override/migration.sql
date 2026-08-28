-- Keep appointment collision protection enabled by default. Authorized admin
-- writes can opt in for one transaction using a transaction-local setting.
CREATE OR REPLACE FUNCTION prevent_blocking_appointment_overlap()
RETURNS trigger AS $$
BEGIN
    IF NEW."status" IN ('pending', 'confirmed', 'checked_in', 'in_progress') THEN
        PERFORM pg_advisory_xact_lock(20260825, NEW."workerId");

        IF COALESCE(current_setting('app.allow_appointment_overlap', TRUE), 'off') <> 'on'
           AND EXISTS (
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

CREATE TABLE "AppointmentOverlapOverride" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "locationId" TEXT NOT NULL,
    "appointmentId" TEXT NOT NULL,
    "performedByMembershipId" TEXT,
    "conflictingAppointmentIds" TEXT[] NOT NULL,
    "reason" TEXT NOT NULL,
    "previousWorkerId" INTEGER,
    "previousStartTime" TIMESTAMPTZ(3),
    "previousEndTime" TIMESTAMPTZ(3),
    "requestedWorkerId" INTEGER NOT NULL,
    "requestedStartTime" TIMESTAMPTZ(3) NOT NULL,
    "requestedEndTime" TIMESTAMPTZ(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AppointmentOverlapOverride_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "AppointmentOverlapOverride_businessId_createdAt_idx"
ON "AppointmentOverlapOverride"("businessId", "createdAt");

CREATE INDEX "AppointmentOverlapOverride_locationId_createdAt_idx"
ON "AppointmentOverlapOverride"("locationId", "createdAt");

CREATE INDEX "AppointmentOverlapOverride_appointmentId_createdAt_idx"
ON "AppointmentOverlapOverride"("appointmentId", "createdAt");

CREATE INDEX "AppointmentOverlapOverride_performedByMembershipId_createdAt_idx"
ON "AppointmentOverlapOverride"("performedByMembershipId", "createdAt");

ALTER TABLE "AppointmentOverlapOverride"
ADD CONSTRAINT "AppointmentOverlapOverride_businessId_fkey"
FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "AppointmentOverlapOverride"
ADD CONSTRAINT "AppointmentOverlapOverride_locationId_businessId_fkey"
FOREIGN KEY ("locationId", "businessId") REFERENCES "Location"("id", "businessId") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "AppointmentOverlapOverride"
ADD CONSTRAINT "AppointmentOverlapOverride_appointmentId_fkey"
FOREIGN KEY ("appointmentId") REFERENCES "Appointment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "AppointmentOverlapOverride"
ADD CONSTRAINT "AppointmentOverlapOverride_performedByMembershipId_fkey"
FOREIGN KEY ("performedByMembershipId") REFERENCES "BusinessMembership"("id") ON DELETE SET NULL ON UPDATE CASCADE;
