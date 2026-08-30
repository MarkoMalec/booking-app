-- Commercial entitlement per Business.
--
-- The plan catalog lives in application code; this table records which plan a
-- business is on, whether it is a free demo or a paying customer, and optional
-- per-business overrides so one account can be adjusted without inventing a new
-- plan. Until billing is automated, a business is activated by updating the
-- "status" (and "planKey") column here directly.

CREATE TYPE "SubscriptionStatus" AS ENUM (
    'DEMO',
    'ACTIVE',
    'PAST_DUE',
    'SUSPENDED',
    'CANCELED'
);

CREATE TABLE "Subscription" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "planKey" TEXT NOT NULL DEFAULT 'demo',
    "status" "SubscriptionStatus" NOT NULL DEFAULT 'DEMO',
    "trialEndsAt" TIMESTAMPTZ(3),
    "currentPeriodEnd" TIMESTAMPTZ(3),
    "locationLimit" INTEGER,
    "workerLimit" INTEGER,
    "serviceLimit" INTEGER,
    "appointmentLimit" INTEGER,
    "publicBookingEnabled" BOOLEAN,
    "emailSendingEnabled" BOOLEAN,
    "activatedAt" TIMESTAMPTZ(3),
    "activatedBy" TEXT,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Subscription_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Subscription_businessId_key" ON "Subscription"("businessId");
CREATE INDEX "Subscription_status_idx" ON "Subscription"("status");

ALTER TABLE "Subscription" ADD CONSTRAINT "Subscription_businessId_fkey"
FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Every business that already exists predates self-service signup and is a real
-- customer, so it is activated rather than demoted to the demo tier. Businesses
-- created from here on get a DEMO row from the registration flow.
INSERT INTO "Subscription" ("id", "businessId", "planKey", "status", "activatedAt", "note")
SELECT
    'sub_' || "id",
    "id",
    'standard',
    'ACTIVE',
    NOW(),
    'Backfilled on introduction of subscriptions: pre-existing business.'
FROM "Business";
