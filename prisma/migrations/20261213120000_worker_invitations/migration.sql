-- E-mailed worker invitations.
--
-- Until now a worker could only be added by typing their password for them.
-- An invitation carries the business, the location they will work at and the
-- address; the account itself is created when the invitee accepts.
CREATE TABLE "WorkerInvitation" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "locationId" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "name" TEXT,
    "tokenHash" TEXT NOT NULL,
    "invitedByMembershipId" TEXT,
    "expiresAt" TIMESTAMPTZ(3) NOT NULL,
    "acceptedAt" TIMESTAMPTZ(3),
    "revokedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "WorkerInvitation_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "WorkerInvitation_tokenHash_key" ON "WorkerInvitation"("tokenHash");
CREATE INDEX "WorkerInvitation_businessId_acceptedAt_revokedAt_idx" ON "WorkerInvitation"("businessId", "acceptedAt", "revokedAt");
CREATE INDEX "WorkerInvitation_email_idx" ON "WorkerInvitation"("email");

ALTER TABLE "WorkerInvitation" ADD CONSTRAINT "WorkerInvitation_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "WorkerInvitation" ADD CONSTRAINT "WorkerInvitation_locationId_businessId_fkey" FOREIGN KEY ("locationId", "businessId") REFERENCES "Location"("id", "businessId") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "WorkerInvitation" ADD CONSTRAINT "WorkerInvitation_invitedByMembershipId_fkey" FOREIGN KEY ("invitedByMembershipId") REFERENCES "BusinessMembership"("id") ON DELETE SET NULL ON UPDATE CASCADE;
