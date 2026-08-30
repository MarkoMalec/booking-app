-- Adds the TRIAL subscription status and the append-only audit trail behind it.
--
-- TRIAL is a time-boxed evaluation: entitlements resolve against the real plan
-- (public booking and e-mail included) until `Subscription.trialEndsAt` passes,
-- after which they fall back to DEMO on read. Nothing has to run for a trial to
-- expire, so there is no sweep to schedule and no way for one to be missed.
--
-- Note for PostgreSQL < 12: `ALTER TYPE ... ADD VALUE` cannot run inside a
-- transaction block there. Supabase and every supported Postgres are >= 12, and
-- the new value is not used by this migration, so it applies cleanly.

ALTER TYPE "SubscriptionStatus" ADD VALUE 'TRIAL' AFTER 'DEMO';

CREATE TABLE "SubscriptionEvent" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actorLabel" TEXT NOT NULL,
    "actorUserId" TEXT,
    "command" TEXT NOT NULL,
    "fromStatus" "SubscriptionStatus",
    "toStatus" "SubscriptionStatus" NOT NULL,
    "fromPlanKey" TEXT,
    "toPlanKey" TEXT NOT NULL,
    "note" TEXT,

    CONSTRAINT "SubscriptionEvent_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "SubscriptionEvent_businessId_at_idx" ON "SubscriptionEvent"("businessId", "at");

ALTER TABLE "SubscriptionEvent"
    ADD CONSTRAINT "SubscriptionEvent_businessId_fkey"
    FOREIGN KEY ("businessId") REFERENCES "Business"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
