CREATE TABLE "Client" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT,
    "normalizedPhone" TEXT,
    "email" TEXT,
    "normalizedEmail" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deletedAt" TIMESTAMP(3),
    CONSTRAINT "Client_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "Appointment" ADD COLUMN "clientId" TEXT;

-- Backfill one client per existing non-empty normalized phone number.
INSERT INTO "Client" (
    "id", "businessId", "name", "phone", "normalizedPhone", "email"
)
SELECT DISTINCT ON (source."businessId", source."normalizedPhone")
    'legacy_' || md5(source."businessId" || ':phone:' || source."normalizedPhone"),
    source."businessId",
    source."name",
    source."phone",
    source."normalizedPhone",
    NULLIF(lower(trim(source."email")), '')
FROM (
    SELECT
        appointment."businessId",
        appointment."name",
        appointment."phone",
        appointment."email",
        regexp_replace(appointment."phone", '[^0-9]', '', 'g') AS "normalizedPhone",
        appointment."startTime"
    FROM "Appointment" appointment
) source
WHERE source."normalizedPhone" <> ''
ORDER BY source."businessId", source."normalizedPhone", source."startTime" DESC;

-- Email-only historical appointments still become reusable clients.
INSERT INTO "Client" (
    "id", "businessId", "name", "email", "normalizedEmail"
)
SELECT DISTINCT ON (source."businessId", source."normalizedEmail")
    'legacy_' || md5(source."businessId" || ':email:' || source."normalizedEmail"),
    source."businessId",
    source."name",
    source."email",
    source."normalizedEmail"
FROM (
    SELECT
        appointment."businessId",
        appointment."name",
        appointment."email",
        regexp_replace(appointment."phone", '[^0-9]', '', 'g') AS "normalizedPhone",
        lower(trim(appointment."email")) AS "normalizedEmail",
        appointment."startTime"
    FROM "Appointment" appointment
) source
WHERE source."normalizedPhone" = ''
  AND source."normalizedEmail" IS NOT NULL
  AND source."normalizedEmail" <> ''
ORDER BY source."businessId", source."normalizedEmail", source."startTime" DESC;

UPDATE "Appointment" appointment
SET "clientId" = client."id"
FROM "Client" client
WHERE appointment."businessId" = client."businessId"
  AND client."normalizedPhone" IS NOT NULL
  AND regexp_replace(appointment."phone", '[^0-9]', '', 'g') = client."normalizedPhone";

UPDATE "Appointment" appointment
SET "clientId" = client."id"
FROM "Client" client
WHERE appointment."clientId" IS NULL
  AND appointment."businessId" = client."businessId"
  AND client."normalizedEmail" IS NOT NULL
  AND lower(trim(appointment."email")) = client."normalizedEmail";

CREATE UNIQUE INDEX "Client_businessId_normalizedPhone_key"
ON "Client"("businessId", "normalizedPhone");
CREATE UNIQUE INDEX "Client_businessId_normalizedEmail_key"
ON "Client"("businessId", "normalizedEmail");
CREATE INDEX "Client_businessId_name_idx" ON "Client"("businessId", "name");
CREATE INDEX "Appointment_clientId_startTime_idx" ON "Appointment"("clientId", "startTime");

ALTER TABLE "Client" ADD CONSTRAINT "Client_businessId_fkey"
FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Appointment" ADD CONSTRAINT "Appointment_clientId_fkey"
FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE SET NULL ON UPDATE CASCADE;
