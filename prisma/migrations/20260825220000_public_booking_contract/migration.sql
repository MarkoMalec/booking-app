ALTER TABLE "Appointment"
ADD COLUMN "idempotencyKey" TEXT,
ADD COLUMN "idempotencyFingerprint" TEXT;

CREATE UNIQUE INDEX "Appointment_businessId_idempotencyKey_key"
ON "Appointment"("businessId", "idempotencyKey");

CREATE TABLE "BookingConfirmationToken" (
    "id" TEXT NOT NULL,
    "appointmentId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMPTZ(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BookingConfirmationToken_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "BookingConfirmationToken_tokenHash_key"
ON "BookingConfirmationToken"("tokenHash");

CREATE INDEX "BookingConfirmationToken_appointmentId_expiresAt_idx"
ON "BookingConfirmationToken"("appointmentId", "expiresAt");

ALTER TABLE "BookingConfirmationToken"
ADD CONSTRAINT "BookingConfirmationToken_appointmentId_fkey"
FOREIGN KEY ("appointmentId") REFERENCES "Appointment"("id")
ON DELETE CASCADE ON UPDATE CASCADE;
