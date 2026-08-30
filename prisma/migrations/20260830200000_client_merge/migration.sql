-- Client merging ("Spajanje klijenata").
--
-- Two profiles for one person appear whenever the same client books once by
-- phone and once by e-mail, or a receptionist types the name slightly
-- differently. Merging re-points that person's appointments, bookings and
-- waiting-list requests onto one surviving profile and archives the rest.
--
-- The archived duplicate is kept rather than deleted, and `mergedIntoId` records
-- where its history went: an old dashboard link, a bookmark or an exported
-- report still resolves to a real client instead of dead-ending. The column is
-- nullable and ON DELETE SET NULL, so purging a business or a client never
-- fails on this pointer.

ALTER TABLE "Client" ADD COLUMN "mergedIntoId" TEXT;

CREATE INDEX "Client_mergedIntoId_idx" ON "Client"("mergedIntoId");

ALTER TABLE "Client" ADD CONSTRAINT "Client_mergedIntoId_fkey" FOREIGN KEY ("mergedIntoId") REFERENCES "Client"("id") ON DELETE SET NULL ON UPDATE CASCADE;
