CREATE TYPE "ShiftBreakMode" AS ENUM ('INHERIT', 'CUSTOM', 'NONE');

ALTER TABLE "WorkerShift"
    ADD COLUMN "isPlannerOverride" BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN "breakMode" "ShiftBreakMode" NOT NULL DEFAULT 'INHERIT',
    ADD COLUMN "note" TEXT,
    ADD COLUMN "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ADD COLUMN "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

ALTER TABLE "WorkerBreak"
    ADD COLUMN "workerShiftId" INTEGER;

CREATE INDEX "WorkerBreak_workerShiftId_idx" ON "WorkerBreak"("workerShiftId");

ALTER TABLE "WorkerBreak" ADD CONSTRAINT "WorkerBreak_workerShiftId_fkey"
FOREIGN KEY ("workerShiftId") REFERENCES "WorkerShift"("id") ON DELETE CASCADE ON UPDATE CASCADE;
