-- Minimal multi-tenant foundation. Existing data is preserved under the
-- default business used by the current public website.
CREATE TABLE "Business" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Business_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Business_slug_key" ON "Business"("slug");

INSERT INTO "Business" ("id", "slug")
VALUES ('default-business', 'default');

ALTER TABLE "BusinessSettings" DROP CONSTRAINT "BusinessSettings_singleton_check";
CREATE SEQUENCE "BusinessSettings_id_seq" AS INTEGER OWNED BY "BusinessSettings"."id";
SELECT setval('"BusinessSettings_id_seq"', COALESCE(MAX("id"), 1), true)
FROM "BusinessSettings";
ALTER TABLE "BusinessSettings"
    ALTER COLUMN "id" SET DEFAULT nextval('"BusinessSettings_id_seq"'),
    ADD COLUMN "businessId" TEXT;

ALTER TABLE "Service" ADD COLUMN "businessId" TEXT;
ALTER TABLE "ServiceCategory" ADD COLUMN "businessId" TEXT;
ALTER TABLE "Worker" ADD COLUMN "businessId" TEXT;
ALTER TABLE "Appointment" ADD COLUMN "businessId" TEXT;

UPDATE "BusinessSettings" SET "businessId" = 'default-business';
UPDATE "Service" SET "businessId" = 'default-business';
UPDATE "ServiceCategory" SET "businessId" = 'default-business';
UPDATE "Worker" SET "businessId" = 'default-business';
UPDATE "Appointment" SET "businessId" = 'default-business';

ALTER TABLE "BusinessSettings" ALTER COLUMN "businessId" SET NOT NULL;
ALTER TABLE "Service" ALTER COLUMN "businessId" SET NOT NULL;
ALTER TABLE "ServiceCategory" ALTER COLUMN "businessId" SET NOT NULL;
ALTER TABLE "Worker" ALTER COLUMN "businessId" SET NOT NULL;
ALTER TABLE "Appointment" ALTER COLUMN "businessId" SET NOT NULL;

CREATE TABLE "BusinessMembership" (
    "businessId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "roleId" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "BusinessMembership_pkey" PRIMARY KEY ("businessId", "userId")
);

INSERT INTO "BusinessMembership" ("businessId", "userId", "roleId")
SELECT 'default-business', "id", "roleId" FROM "User";

DROP INDEX "Service_name_key";
DROP INDEX "ServiceCategory_name_key";

CREATE UNIQUE INDEX "BusinessSettings_businessId_key" ON "BusinessSettings"("businessId");
CREATE UNIQUE INDEX "Service_businessId_name_key" ON "Service"("businessId", "name");
CREATE INDEX "Service_businessId_categoryId_idx" ON "Service"("businessId", "categoryId");
CREATE UNIQUE INDEX "ServiceCategory_businessId_name_key" ON "ServiceCategory"("businessId", "name");
CREATE INDEX "ServiceCategory_businessId_idx" ON "ServiceCategory"("businessId");
CREATE INDEX "Worker_businessId_idx" ON "Worker"("businessId");
CREATE INDEX "Appointment_businessId_startTime_idx" ON "Appointment"("businessId", "startTime");
CREATE INDEX "Appointment_businessId_status_startTime_idx" ON "Appointment"("businessId", "status", "startTime");
CREATE INDEX "BusinessMembership_userId_idx" ON "BusinessMembership"("userId");
CREATE INDEX "BusinessMembership_businessId_roleId_idx" ON "BusinessMembership"("businessId", "roleId");

ALTER TABLE "BusinessSettings" ADD CONSTRAINT "BusinessSettings_businessId_fkey"
FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Service" ADD CONSTRAINT "Service_businessId_fkey"
FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ServiceCategory" ADD CONSTRAINT "ServiceCategory_businessId_fkey"
FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Worker" ADD CONSTRAINT "Worker_businessId_fkey"
FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Appointment" ADD CONSTRAINT "Appointment_businessId_fkey"
FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "BusinessMembership" ADD CONSTRAINT "BusinessMembership_businessId_fkey"
FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "BusinessMembership" ADD CONSTRAINT "BusinessMembership_userId_fkey"
FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "BusinessMembership" ADD CONSTRAINT "BusinessMembership_roleId_fkey"
FOREIGN KEY ("roleId") REFERENCES "Role"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
