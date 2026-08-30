-- Brute-force throttle for the sign-in and registration forms.
--
-- Kept in the database on purpose: the app runs on serverless instances, so an
-- in-process counter would reset on every cold start and protect nothing. One
-- row per throttle key (per IP and per e-mail), upserted on each attempt.

CREATE TABLE "AuthThrottle" (
    "key" TEXT NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "windowStartsAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "blockedUntil" TIMESTAMPTZ(3),
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AuthThrottle_pkey" PRIMARY KEY ("key")
);

-- Supports sweeping expired blocks.
CREATE INDEX "AuthThrottle_blockedUntil_idx" ON "AuthThrottle"("blockedUntil");
