-- Waiting list.
--
-- A `WaitlistEntry` is a standing request for a *window* -- a date range, an
-- optional set of weekdays and an optional time-of-day range -- rather than for
-- a fixed time. When a slot frees up, the same slot generator the public
-- booking form uses decides whether the entry's services actually fit into it,
-- and a `WaitlistOffer` records the concrete slot handed to one client together
-- with the token that claims it.
--
-- A SEQUENTIAL offer additionally *holds* its window: while such an offer is
-- pending, `generatePublicSlots` hides the slot so the promise made to that one
-- client can be kept. That is why the offer carries `holdsSlot` and why there
-- is an index on (workerId, status, startTime, endTime).

CREATE TYPE "WaitlistMode" AS ENUM ('ALL_AT_ONCE', 'SEQUENTIAL', 'MANUAL');
CREATE TYPE "WaitlistEntryStatus" AS ENUM ('ACTIVE', 'OFFERED', 'BOOKED', 'EXPIRED', 'CANCELLED');
CREATE TYPE "WaitlistOfferStatus" AS ENUM ('PENDING', 'ACCEPTED', 'DECLINED', 'EXPIRED', 'SUPERSEDED');
CREATE TYPE "WaitlistSource" AS ENUM ('ONLINE', 'STAFF');

ALTER TABLE "LocationSettings"
    ADD COLUMN "waitlistEnabled" BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN "waitlistMode" "WaitlistMode" NOT NULL DEFAULT 'ALL_AT_ONCE',
    ADD COLUMN "waitlistResponseMinutes" INTEGER NOT NULL DEFAULT 30,
    ADD COLUMN "waitlistMaxOffersPerSlot" INTEGER NOT NULL DEFAULT 5,
    ADD COLUMN "waitlistMaxPerClient" INTEGER NOT NULL DEFAULT 3;

CREATE TABLE "WaitlistEntry" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "locationId" TEXT NOT NULL,
    "clientId" TEXT,
    "name" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "email" TEXT,
    "note" TEXT,
    "serviceIds" INTEGER[],
    "workerId" INTEGER,
    "earliestDate" DATE NOT NULL,
    "latestDate" DATE NOT NULL,
    "daysOfWeek" INTEGER[],
    "earliestTime" TEXT,
    "latestTime" TEXT,
    "status" "WaitlistEntryStatus" NOT NULL DEFAULT 'ACTIVE',
    "source" "WaitlistSource" NOT NULL DEFAULT 'ONLINE',
    "priority" INTEGER NOT NULL DEFAULT 0,
    "manageTokenHash" TEXT NOT NULL,
    "notifiedCount" INTEGER NOT NULL DEFAULT 0,
    "lastNotifiedAt" TIMESTAMPTZ(3),
    "bookingId" TEXT,
    "closedAt" TIMESTAMPTZ(3),
    "closedReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WaitlistEntry_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "WaitlistEntry_manageTokenHash_key" ON "WaitlistEntry"("manageTokenHash");
CREATE INDEX "WaitlistEntry_locationId_status_earliestDate_latestDate_idx" ON "WaitlistEntry"("locationId", "status", "earliestDate", "latestDate");
CREATE INDEX "WaitlistEntry_businessId_status_createdAt_idx" ON "WaitlistEntry"("businessId", "status", "createdAt");
CREATE INDEX "WaitlistEntry_clientId_status_idx" ON "WaitlistEntry"("clientId", "status");
CREATE INDEX "WaitlistEntry_bookingId_idx" ON "WaitlistEntry"("bookingId");

CREATE TABLE "WaitlistOffer" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "locationId" TEXT NOT NULL,
    "entryId" TEXT NOT NULL,
    "workerId" INTEGER NOT NULL,
    "startTime" TIMESTAMPTZ(3) NOT NULL,
    "endTime" TIMESTAMPTZ(3) NOT NULL,
    "segments" JSONB NOT NULL,
    "totalPrice" DOUBLE PRECISION,
    "tokenHash" TEXT NOT NULL,
    "status" "WaitlistOfferStatus" NOT NULL DEFAULT 'PENDING',
    "holdsSlot" BOOLEAN NOT NULL DEFAULT false,
    "expiresAt" TIMESTAMPTZ(3) NOT NULL,
    "sentAt" TIMESTAMPTZ(3),
    "respondedAt" TIMESTAMPTZ(3),
    "bookingId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WaitlistOffer_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "WaitlistOffer_tokenHash_key" ON "WaitlistOffer"("tokenHash");
CREATE INDEX "WaitlistOffer_entryId_createdAt_idx" ON "WaitlistOffer"("entryId", "createdAt");
CREATE INDEX "WaitlistOffer_businessId_status_expiresAt_idx" ON "WaitlistOffer"("businessId", "status", "expiresAt");
CREATE INDEX "WaitlistOffer_locationId_status_startTime_idx" ON "WaitlistOffer"("locationId", "status", "startTime");
CREATE INDEX "WaitlistOffer_workerId_status_startTime_endTime_idx" ON "WaitlistOffer"("workerId", "status", "startTime", "endTime");

ALTER TABLE "WaitlistEntry" ADD CONSTRAINT "WaitlistEntry_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "WaitlistEntry" ADD CONSTRAINT "WaitlistEntry_locationId_businessId_fkey" FOREIGN KEY ("locationId", "businessId") REFERENCES "Location"("id", "businessId") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "WaitlistEntry" ADD CONSTRAINT "WaitlistEntry_clientId_businessId_fkey" FOREIGN KEY ("clientId", "businessId") REFERENCES "Client"("id", "businessId") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "WaitlistEntry" ADD CONSTRAINT "WaitlistEntry_workerId_businessId_fkey" FOREIGN KEY ("workerId", "businessId") REFERENCES "Worker"("id", "businessId") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "WaitlistEntry" ADD CONSTRAINT "WaitlistEntry_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "WaitlistOffer" ADD CONSTRAINT "WaitlistOffer_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "WaitlistOffer" ADD CONSTRAINT "WaitlistOffer_locationId_businessId_fkey" FOREIGN KEY ("locationId", "businessId") REFERENCES "Location"("id", "businessId") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "WaitlistOffer" ADD CONSTRAINT "WaitlistOffer_entryId_fkey" FOREIGN KEY ("entryId") REFERENCES "WaitlistEntry"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "WaitlistOffer" ADD CONSTRAINT "WaitlistOffer_workerId_businessId_fkey" FOREIGN KEY ("workerId", "businessId") REFERENCES "Worker"("id", "businessId") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "WaitlistOffer" ADD CONSTRAINT "WaitlistOffer_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE SET NULL ON UPDATE CASCADE;
