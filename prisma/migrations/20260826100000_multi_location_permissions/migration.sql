-- Multi-location, scoped membership, delegated permission, and worker transfer foundation.
-- Existing single-location data is preserved under one generated "main" location per business.

CREATE TYPE "BusinessRole" AS ENUM ('OWNER', 'MEMBER');
CREATE TYPE "MembershipStatus" AS ENUM ('INVITED', 'ACTIVE', 'SUSPENDED');
CREATE TYPE "LocationRole" AS ENUM ('MANAGER', 'VIEWER');
CREATE TYPE "LocationStatus" AS ENUM ('ACTIVE', 'ARCHIVED');
CREATE TYPE "WorkerStatus" AS ENUM ('ACTIVE', 'ARCHIVED');
CREATE TYPE "WorkerLocationAssignmentKind" AS ENUM ('HOME', 'REGULAR');
CREATE TYPE "PermissionScope" AS ENUM ('BUSINESS', 'LOCATION');
CREATE TYPE "PermissionEffect" AS ENUM ('ALLOW', 'DENY');
CREATE TYPE "WorkerTransferRequestKind" AS ENUM ('OFFER', 'REQUEST');
CREATE TYPE "WorkerTransferStatus" AS ENUM (
    'PENDING_APPROVAL', 'APPROVED', 'REJECTED', 'CANCELLED', 'REVOKED'
);

ALTER TABLE "BusinessSettings"
    ADD COLUMN "legalName" TEXT,
    ADD COLUMN "oib" TEXT,
    ADD COLUMN "vatId" TEXT,
    ADD COLUMN "registeredAddress" TEXT,
    ADD COLUMN "billingAddress" TEXT;

ALTER TABLE "BusinessMembership"
    ADD COLUMN "id" TEXT,
    ADD COLUMN "businessRole" "BusinessRole" NOT NULL DEFAULT 'MEMBER',
    ADD COLUMN "status" "MembershipStatus" NOT NULL DEFAULT 'ACTIVE',
    ADD COLUMN "joinedAt" TIMESTAMP(3);

UPDATE "BusinessMembership" membership
SET
    "id" = 'bm_' || md5(membership."businessId" || ':' || membership."userId"),
    "joinedAt" = membership."createdAt",
    "businessRole" = CASE
        WHEN role."name" = 'ADMIN' THEN 'OWNER'::"BusinessRole"
        ELSE 'MEMBER'::"BusinessRole"
    END
FROM "Role" role
WHERE role."id" = membership."roleId";

ALTER TABLE "BusinessMembership" ALTER COLUMN "id" SET NOT NULL;
CREATE UNIQUE INDEX "BusinessMembership_id_key" ON "BusinessMembership"("id");

CREATE TABLE "Location" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "addressLine1" TEXT,
    "addressLine2" TEXT,
    "postalCode" TEXT,
    "city" TEXT,
    "countryCode" TEXT NOT NULL DEFAULT 'HR',
    "contactEmail" TEXT,
    "contactPhone" TEXT,
    "timezone" TEXT NOT NULL DEFAULT 'Europe/Zagreb',
    "status" "LocationStatus" NOT NULL DEFAULT 'ACTIVE',
    "publicBookingEnabled" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "archivedAt" TIMESTAMP(3),
    CONSTRAINT "Location_pkey" PRIMARY KEY ("id")
);

INSERT INTO "Location" (
    "id", "businessId", "slug", "name", "addressLine1", "contactEmail",
    "contactPhone", "timezone", "createdAt"
)
SELECT
    'loc_' || md5(business."id"),
    business."id",
    'main',
    COALESCE(settings."businessName", 'Main location'),
    settings."address",
    settings."contactEmail",
    settings."contactPhone",
    COALESCE(settings."timezone", 'Europe/Zagreb'),
    business."createdAt"
FROM "Business" business
LEFT JOIN "BusinessSettings" settings ON settings."businessId" = business."id";

CREATE UNIQUE INDEX "Location_businessId_slug_key" ON "Location"("businessId", "slug");
CREATE UNIQUE INDEX "Location_id_businessId_key" ON "Location"("id", "businessId");
CREATE INDEX "Location_businessId_status_idx" ON "Location"("businessId", "status");

CREATE TABLE "LocationSettings" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "locationId" TEXT NOT NULL,
    "bookingHorizonDays" INTEGER NOT NULL DEFAULT 14,
    "minimumLeadMinutes" INTEGER NOT NULL DEFAULT 60,
    "slotIntervalMinutes" INTEGER NOT NULL DEFAULT 15,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "LocationSettings_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "LocationSettings_horizon_check" CHECK ("bookingHorizonDays" BETWEEN 1 AND 365),
    CONSTRAINT "LocationSettings_lead_check" CHECK ("minimumLeadMinutes" BETWEEN 0 AND 10080),
    CONSTRAINT "LocationSettings_interval_check" CHECK ("slotIntervalMinutes" BETWEEN 5 AND 120)
);

INSERT INTO "LocationSettings" (
    "id", "businessId", "locationId", "bookingHorizonDays",
    "minimumLeadMinutes", "slotIntervalMinutes"
)
SELECT
    'locset_' || md5(location."id"),
    location."businessId",
    location."id",
    COALESCE(settings."bookingHorizonDays", 14),
    COALESCE(settings."minimumLeadMinutes", 60),
    COALESCE(settings."slotIntervalMinutes", 15)
FROM "Location" location
LEFT JOIN "BusinessSettings" settings ON settings."businessId" = location."businessId";

CREATE UNIQUE INDEX "LocationSettings_locationId_key" ON "LocationSettings"("locationId");
CREATE UNIQUE INDEX "LocationSettings_locationId_businessId_key"
ON "LocationSettings"("locationId", "businessId");
CREATE INDEX "LocationSettings_businessId_idx" ON "LocationSettings"("businessId");

CREATE TABLE "LocationOpeningHour" (
    "id" SERIAL NOT NULL,
    "locationId" TEXT NOT NULL,
    "dayOfWeek" INTEGER NOT NULL,
    "opensAt" TEXT NOT NULL,
    "closesAt" TEXT NOT NULL,
    "isClosed" BOOLEAN NOT NULL DEFAULT false,
    CONSTRAINT "LocationOpeningHour_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "LocationOpeningHour_weekday_check" CHECK ("dayOfWeek" BETWEEN 0 AND 6),
    CONSTRAINT "LocationOpeningHour_open_check" CHECK ("opensAt" ~ '^(?:[01][0-9]|2[0-3]):[0-5][0-9]$'),
    CONSTRAINT "LocationOpeningHour_close_check" CHECK ("closesAt" ~ '^(?:[01][0-9]|2[0-3]):[0-5][0-9]$'),
    CONSTRAINT "LocationOpeningHour_range_check" CHECK ("isClosed" OR "opensAt" < "closesAt")
);

INSERT INTO "LocationOpeningHour" ("locationId", "dayOfWeek", "opensAt", "closesAt", "isClosed")
SELECT location."id", hours."dayOfWeek", hours."opensAt", hours."closesAt", hours."isClosed"
FROM "BusinessOpeningHour" hours
JOIN "BusinessSettings" settings ON settings."id" = hours."businessSettingsId"
JOIN "Location" location ON location."businessId" = settings."businessId" AND location."slug" = 'main';

INSERT INTO "LocationOpeningHour" (
    "locationId", "dayOfWeek", "opensAt", "closesAt", "isClosed"
)
SELECT
    location."id",
    weekday."dayOfWeek",
    '09:00',
    '17:00',
    weekday."dayOfWeek" = 0
FROM "Location" location
CROSS JOIN generate_series(0, 6) AS weekday("dayOfWeek")
WHERE NOT EXISTS (
    SELECT 1
    FROM "LocationOpeningHour" existing
    WHERE existing."locationId" = location."id"
      AND existing."dayOfWeek" = weekday."dayOfWeek"
);

CREATE UNIQUE INDEX "LocationOpeningHour_locationId_dayOfWeek_key"
ON "LocationOpeningHour"("locationId", "dayOfWeek");

CREATE TABLE "LocationClosure" (
    "id" SERIAL NOT NULL,
    "locationId" TEXT NOT NULL,
    "startsAt" TIMESTAMPTZ(3) NOT NULL,
    "endsAt" TIMESTAMPTZ(3) NOT NULL,
    "reason" TEXT,
    CONSTRAINT "LocationClosure_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "LocationClosure_range_check" CHECK ("startsAt" < "endsAt")
);

INSERT INTO "LocationClosure" ("locationId", "startsAt", "endsAt", "reason")
SELECT location."id", closure."startsAt", closure."endsAt", closure."reason"
FROM "BusinessClosure" closure
JOIN "BusinessSettings" settings ON settings."id" = closure."businessSettingsId"
JOIN "Location" location ON location."businessId" = settings."businessId" AND location."slug" = 'main';

CREATE INDEX "LocationClosure_locationId_startsAt_endsAt_idx"
ON "LocationClosure"("locationId", "startsAt", "endsAt");

CREATE TABLE "LocationMembership" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "locationId" TEXT NOT NULL,
    "businessMembershipId" TEXT NOT NULL,
    "role" "LocationRole" NOT NULL,
    "status" "MembershipStatus" NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "LocationMembership_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "LocationMembership_businessMembershipId_locationId_key"
ON "LocationMembership"("businessMembershipId", "locationId");
CREATE INDEX "LocationMembership_businessId_locationId_role_idx"
ON "LocationMembership"("businessId", "locationId", "role");

CREATE TABLE "PermissionOverride" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "locationId" TEXT,
    "granteeMembershipId" TEXT NOT NULL,
    "grantedByMembershipId" TEXT NOT NULL,
    "permission" TEXT NOT NULL,
    "scope" "PermissionScope" NOT NULL,
    "effect" "PermissionEffect" NOT NULL DEFAULT 'ALLOW',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PermissionOverride_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "PermissionOverride_scope_check" CHECK (
        ("scope" = 'BUSINESS' AND "locationId" IS NULL) OR
        ("scope" = 'LOCATION' AND "locationId" IS NOT NULL)
    )
);

CREATE UNIQUE INDEX "PermissionOverride_business_grantee_permission_key"
ON "PermissionOverride"("businessId", "granteeMembershipId", "permission")
WHERE "locationId" IS NULL;
CREATE UNIQUE INDEX "PermissionOverride_location_grantee_permission_key"
ON "PermissionOverride"("locationId", "granteeMembershipId", "permission")
WHERE "locationId" IS NOT NULL;
CREATE INDEX "PermissionOverride_businessId_granteeMembershipId_permission_idx"
ON "PermissionOverride"("businessId", "granteeMembershipId", "permission");
CREATE INDEX "PermissionOverride_locationId_granteeMembershipId_idx"
ON "PermissionOverride"("locationId", "granteeMembershipId");

CREATE TABLE "LocationService" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "locationId" TEXT NOT NULL,
    "serviceId" INTEGER NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "priceOverride" DOUBLE PRECISION,
    "durationOverride" INTEGER,
    CONSTRAINT "LocationService_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "LocationService_price_check" CHECK ("priceOverride" IS NULL OR "priceOverride" >= 0),
    CONSTRAINT "LocationService_duration_check" CHECK (
        "durationOverride" IS NULL OR "durationOverride" BETWEEN 5 AND 1440
    )
);

INSERT INTO "LocationService" ("id", "businessId", "locationId", "serviceId")
SELECT
    'locsvc_' || md5(location."id" || ':' || service."id"::text),
    service."businessId",
    location."id",
    service."id"
FROM "Service" service
JOIN "Location" location ON location."businessId" = service."businessId" AND location."slug" = 'main';

CREATE UNIQUE INDEX "LocationService_locationId_serviceId_key"
ON "LocationService"("locationId", "serviceId");
CREATE INDEX "LocationService_businessId_serviceId_idx"
ON "LocationService"("businessId", "serviceId");

ALTER TABLE "Worker"
    ADD COLUMN "status" "WorkerStatus" NOT NULL DEFAULT 'ACTIVE',
    ADD COLUMN "archivedAt" TIMESTAMP(3);
CREATE UNIQUE INDEX "Worker_id_businessId_key" ON "Worker"("id", "businessId");
CREATE UNIQUE INDEX "Service_id_businessId_key" ON "Service"("id", "businessId");
CREATE UNIQUE INDEX "Client_id_businessId_key" ON "Client"("id", "businessId");

CREATE TABLE "WorkerLocationAssignment" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "workerId" INTEGER NOT NULL,
    "locationId" TEXT NOT NULL,
    "kind" "WorkerLocationAssignmentKind" NOT NULL,
    "startsAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endsAt" TIMESTAMPTZ(3),
    "createdByMembershipId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "WorkerLocationAssignment_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "WorkerLocationAssignment_range_check" CHECK ("endsAt" IS NULL OR "startsAt" < "endsAt")
);

INSERT INTO "WorkerLocationAssignment" (
    "id", "businessId", "workerId", "locationId", "kind", "startsAt"
)
SELECT
    'wla_' || md5(worker."businessId" || ':' || worker."id"::text),
    worker."businessId",
    worker."id",
    location."id",
    'HOME',
    business."createdAt"
FROM "Worker" worker
JOIN "Business" business ON business."id" = worker."businessId"
JOIN "Location" location ON location."businessId" = worker."businessId" AND location."slug" = 'main';

CREATE UNIQUE INDEX "WorkerLocationAssignment_one_active_home_key"
ON "WorkerLocationAssignment"("workerId")
WHERE "kind" = 'HOME' AND "endsAt" IS NULL;
CREATE INDEX "WorkerLocationAssignment_businessId_workerId_startsAt_endsAt_idx"
ON "WorkerLocationAssignment"("businessId", "workerId", "startsAt", "endsAt");
CREATE INDEX "WorkerLocationAssignment_locationId_startsAt_endsAt_idx"
ON "WorkerLocationAssignment"("locationId", "startsAt", "endsAt");

CREATE TABLE "WorkerTransfer" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "workerId" INTEGER NOT NULL,
    "sourceLocationId" TEXT NOT NULL,
    "destinationLocationId" TEXT NOT NULL,
    "requestKind" "WorkerTransferRequestKind" NOT NULL,
    "startsAt" TIMESTAMPTZ(3) NOT NULL,
    "endsAt" TIMESTAMPTZ(3) NOT NULL,
    "reason" TEXT,
    "status" "WorkerTransferStatus" NOT NULL DEFAULT 'PENDING_APPROVAL',
    "requestedByMembershipId" TEXT NOT NULL,
    "decidedByMembershipId" TEXT,
    "decidedAt" TIMESTAMPTZ(3),
    "decisionNote" TEXT,
    "ownerOverrideReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "WorkerTransfer_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "WorkerTransfer_range_check" CHECK ("startsAt" < "endsAt"),
    CONSTRAINT "WorkerTransfer_locations_check" CHECK ("sourceLocationId" <> "destinationLocationId")
);

CREATE INDEX "WorkerTransfer_businessId_status_startsAt_endsAt_idx"
ON "WorkerTransfer"("businessId", "status", "startsAt", "endsAt");
CREATE INDEX "WorkerTransfer_workerId_status_startsAt_endsAt_idx"
ON "WorkerTransfer"("workerId", "status", "startsAt", "endsAt");
CREATE INDEX "WorkerTransfer_sourceLocationId_status_idx"
ON "WorkerTransfer"("sourceLocationId", "status");
CREATE INDEX "WorkerTransfer_destinationLocationId_status_idx"
ON "WorkerTransfer"("destinationLocationId", "status");

ALTER TABLE "WorkerShift"
    ADD COLUMN "businessId" TEXT,
    ADD COLUMN "locationId" TEXT,
    ADD COLUMN "effectiveFrom" DATE,
    ADD COLUMN "effectiveTo" DATE;
ALTER TABLE "WorkerBreak"
    ADD COLUMN "businessId" TEXT,
    ADD COLUMN "locationId" TEXT;
ALTER TABLE "WorkerScheduleException"
    ADD COLUMN "businessId" TEXT,
    ADD COLUMN "locationId" TEXT;
ALTER TABLE "Appointment" ADD COLUMN "locationId" TEXT;

UPDATE "WorkerShift" shift
SET
    "businessId" = worker."businessId",
    "locationId" = location."id"
FROM "Worker" worker
JOIN "Location" location ON location."businessId" = worker."businessId" AND location."slug" = 'main'
WHERE worker."id" = shift."workerId";

UPDATE "WorkerBreak" break_row
SET
    "businessId" = worker."businessId",
    "locationId" = location."id"
FROM "Worker" worker
JOIN "Location" location ON location."businessId" = worker."businessId" AND location."slug" = 'main'
WHERE worker."id" = break_row."workerId";

UPDATE "WorkerScheduleException" exception
SET "businessId" = worker."businessId"
FROM "Worker" worker
WHERE worker."id" = exception."workerId";

UPDATE "Appointment" appointment
SET "locationId" = location."id"
FROM "Location" location
WHERE location."businessId" = appointment."businessId" AND location."slug" = 'main';

ALTER TABLE "WorkerShift"
    ALTER COLUMN "businessId" SET NOT NULL,
    ALTER COLUMN "locationId" SET NOT NULL;
ALTER TABLE "WorkerBreak"
    ALTER COLUMN "businessId" SET NOT NULL,
    ALTER COLUMN "locationId" SET NOT NULL;
ALTER TABLE "WorkerScheduleException" ALTER COLUMN "businessId" SET NOT NULL;
ALTER TABLE "Appointment" ALTER COLUMN "locationId" SET NOT NULL;

DROP INDEX "WorkerShift_workerId_dayOfWeek_idx";
DROP INDEX "WorkerBreak_workerId_dayOfWeek_idx";
DROP INDEX "WorkerScheduleException_workerId_startsAt_endsAt_idx";
CREATE INDEX "WorkerShift_workerId_locationId_dayOfWeek_idx"
ON "WorkerShift"("workerId", "locationId", "dayOfWeek");
CREATE INDEX "WorkerBreak_workerId_locationId_dayOfWeek_idx"
ON "WorkerBreak"("workerId", "locationId", "dayOfWeek");
CREATE INDEX "WorkerScheduleException_workerId_locationId_startsAt_endsAt_idx"
ON "WorkerScheduleException"("workerId", "locationId", "startsAt", "endsAt");
CREATE INDEX "Appointment_locationId_startTime_idx" ON "Appointment"("locationId", "startTime");
CREATE INDEX "Appointment_locationId_status_startTime_idx"
ON "Appointment"("locationId", "status", "startTime");

ALTER TABLE "Appointment" DROP CONSTRAINT "Appointment_serviceId_fkey";
ALTER TABLE "Appointment" DROP CONSTRAINT "Appointment_workerId_fkey";
ALTER TABLE "Appointment" DROP CONSTRAINT "Appointment_clientId_fkey";
ALTER TABLE "WorkerShift" DROP CONSTRAINT "WorkerShift_workerId_fkey";
ALTER TABLE "WorkerBreak" DROP CONSTRAINT "WorkerBreak_workerId_fkey";
ALTER TABLE "WorkerScheduleException" DROP CONSTRAINT "WorkerScheduleException_workerId_fkey";

ALTER TABLE "Location" ADD CONSTRAINT "Location_businessId_fkey"
FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "LocationSettings" ADD CONSTRAINT "LocationSettings_businessId_fkey"
FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "LocationSettings" ADD CONSTRAINT "LocationSettings_locationId_businessId_fkey"
FOREIGN KEY ("locationId", "businessId") REFERENCES "Location"("id", "businessId") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "LocationOpeningHour" ADD CONSTRAINT "LocationOpeningHour_locationId_fkey"
FOREIGN KEY ("locationId") REFERENCES "Location"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "LocationClosure" ADD CONSTRAINT "LocationClosure_locationId_fkey"
FOREIGN KEY ("locationId") REFERENCES "Location"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "LocationMembership" ADD CONSTRAINT "LocationMembership_businessId_fkey"
FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "LocationMembership" ADD CONSTRAINT "LocationMembership_locationId_businessId_fkey"
FOREIGN KEY ("locationId", "businessId") REFERENCES "Location"("id", "businessId") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "LocationMembership" ADD CONSTRAINT "LocationMembership_businessMembershipId_fkey"
FOREIGN KEY ("businessMembershipId") REFERENCES "BusinessMembership"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PermissionOverride" ADD CONSTRAINT "PermissionOverride_businessId_fkey"
FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PermissionOverride" ADD CONSTRAINT "PermissionOverride_locationId_businessId_fkey"
FOREIGN KEY ("locationId", "businessId") REFERENCES "Location"("id", "businessId") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PermissionOverride" ADD CONSTRAINT "PermissionOverride_granteeMembershipId_fkey"
FOREIGN KEY ("granteeMembershipId") REFERENCES "BusinessMembership"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PermissionOverride" ADD CONSTRAINT "PermissionOverride_grantedByMembershipId_fkey"
FOREIGN KEY ("grantedByMembershipId") REFERENCES "BusinessMembership"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "LocationService" ADD CONSTRAINT "LocationService_locationId_businessId_fkey"
FOREIGN KEY ("locationId", "businessId") REFERENCES "Location"("id", "businessId") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "LocationService" ADD CONSTRAINT "LocationService_serviceId_businessId_fkey"
FOREIGN KEY ("serviceId", "businessId") REFERENCES "Service"("id", "businessId") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "WorkerLocationAssignment" ADD CONSTRAINT "WorkerLocationAssignment_businessId_fkey"
FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "WorkerLocationAssignment" ADD CONSTRAINT "WorkerLocationAssignment_workerId_businessId_fkey"
FOREIGN KEY ("workerId", "businessId") REFERENCES "Worker"("id", "businessId") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "WorkerLocationAssignment" ADD CONSTRAINT "WorkerLocationAssignment_locationId_businessId_fkey"
FOREIGN KEY ("locationId", "businessId") REFERENCES "Location"("id", "businessId") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "WorkerLocationAssignment" ADD CONSTRAINT "WorkerLocationAssignment_createdByMembershipId_fkey"
FOREIGN KEY ("createdByMembershipId") REFERENCES "BusinessMembership"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "WorkerTransfer" ADD CONSTRAINT "WorkerTransfer_businessId_fkey"
FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "WorkerTransfer" ADD CONSTRAINT "WorkerTransfer_workerId_businessId_fkey"
FOREIGN KEY ("workerId", "businessId") REFERENCES "Worker"("id", "businessId") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "WorkerTransfer" ADD CONSTRAINT "WorkerTransfer_sourceLocationId_businessId_fkey"
FOREIGN KEY ("sourceLocationId", "businessId") REFERENCES "Location"("id", "businessId") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "WorkerTransfer" ADD CONSTRAINT "WorkerTransfer_destinationLocationId_businessId_fkey"
FOREIGN KEY ("destinationLocationId", "businessId") REFERENCES "Location"("id", "businessId") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "WorkerTransfer" ADD CONSTRAINT "WorkerTransfer_requestedByMembershipId_fkey"
FOREIGN KEY ("requestedByMembershipId") REFERENCES "BusinessMembership"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "WorkerTransfer" ADD CONSTRAINT "WorkerTransfer_decidedByMembershipId_fkey"
FOREIGN KEY ("decidedByMembershipId") REFERENCES "BusinessMembership"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "WorkerShift" ADD CONSTRAINT "WorkerShift_workerId_businessId_fkey"
FOREIGN KEY ("workerId", "businessId") REFERENCES "Worker"("id", "businessId") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "WorkerShift" ADD CONSTRAINT "WorkerShift_locationId_businessId_fkey"
FOREIGN KEY ("locationId", "businessId") REFERENCES "Location"("id", "businessId") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "WorkerBreak" ADD CONSTRAINT "WorkerBreak_workerId_businessId_fkey"
FOREIGN KEY ("workerId", "businessId") REFERENCES "Worker"("id", "businessId") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "WorkerBreak" ADD CONSTRAINT "WorkerBreak_locationId_businessId_fkey"
FOREIGN KEY ("locationId", "businessId") REFERENCES "Location"("id", "businessId") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "WorkerScheduleException" ADD CONSTRAINT "WorkerScheduleException_workerId_businessId_fkey"
FOREIGN KEY ("workerId", "businessId") REFERENCES "Worker"("id", "businessId") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "WorkerScheduleException" ADD CONSTRAINT "WorkerScheduleException_locationId_businessId_fkey"
FOREIGN KEY ("locationId", "businessId") REFERENCES "Location"("id", "businessId") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Appointment" ADD CONSTRAINT "Appointment_locationId_businessId_fkey"
FOREIGN KEY ("locationId", "businessId") REFERENCES "Location"("id", "businessId") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Appointment" ADD CONSTRAINT "Appointment_serviceId_businessId_fkey"
FOREIGN KEY ("serviceId", "businessId") REFERENCES "Service"("id", "businessId") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Appointment" ADD CONSTRAINT "Appointment_workerId_businessId_fkey"
FOREIGN KEY ("workerId", "businessId") REFERENCES "Worker"("id", "businessId") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Appointment" ADD CONSTRAINT "Appointment_clientId_businessId_fkey"
FOREIGN KEY ("clientId", "businessId") REFERENCES "Client"("id", "businessId") ON DELETE RESTRICT ON UPDATE CASCADE;
