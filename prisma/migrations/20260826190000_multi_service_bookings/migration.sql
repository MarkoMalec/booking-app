CREATE TYPE "MultiServiceBookingMode" AS ENUM (
  'SINGLE_SERVICE',
  'SAME_WORKER',
  'PREFER_SAME_WORKER',
  'ALLOW_DIFFERENT_WORKERS'
);

ALTER TABLE "LocationSettings"
ADD COLUMN "multiServiceBookingMode" "MultiServiceBookingMode" NOT NULL DEFAULT 'SINGLE_SERVICE',
ADD COLUMN "maxInterServiceWaitMinutes" INTEGER NOT NULL DEFAULT 0;

ALTER TABLE "LocationSettings"
ADD CONSTRAINT "LocationSettings_maxInterServiceWaitMinutes_check"
CHECK ("maxInterServiceWaitMinutes" IN (0, 5, 10, 15));

ALTER TABLE "WorkerService"
ADD COLUMN "customPrice" DOUBLE PRECISION;

ALTER TABLE "WorkerService"
ADD CONSTRAINT "WorkerService_customPrice_check"
CHECK ("customPrice" IS NULL OR "customPrice" >= 0);

CREATE TABLE "Booking" (
  "id" TEXT NOT NULL,
  "businessId" TEXT NOT NULL,
  "locationId" TEXT NOT NULL,
  "clientId" TEXT,
  "name" TEXT NOT NULL,
  "phone" TEXT NOT NULL,
  "email" TEXT,
  "description" TEXT,
  "startTime" TIMESTAMPTZ(3) NOT NULL,
  "endTime" TIMESTAMPTZ(3) NOT NULL,
  "totalPrice" DOUBLE PRECISION,
  "status" "AppointmentStatus" NOT NULL DEFAULT 'pending',
  "bookedWithAnyWorker" BOOLEAN NOT NULL DEFAULT false,
  "idempotencyKey" TEXT,
  "idempotencyFingerprint" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Booking_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "Appointment"
ADD COLUMN "bookingId" TEXT,
ADD COLUMN "bookingSequence" INTEGER;

ALTER TABLE "BookingConfirmationToken"
ALTER COLUMN "appointmentId" DROP NOT NULL,
ADD COLUMN "bookingId" TEXT;

CREATE UNIQUE INDEX "Booking_businessId_idempotencyKey_key"
ON "Booking"("businessId", "idempotencyKey");
CREATE UNIQUE INDEX "Booking_id_businessId_locationId_key"
ON "Booking"("id", "businessId", "locationId");
CREATE INDEX "Booking_clientId_startTime_idx" ON "Booking"("clientId", "startTime");
CREATE INDEX "Booking_businessId_startTime_idx" ON "Booking"("businessId", "startTime");
CREATE INDEX "Booking_locationId_startTime_idx" ON "Booking"("locationId", "startTime");
CREATE UNIQUE INDEX "Appointment_bookingId_bookingSequence_key"
ON "Appointment"("bookingId", "bookingSequence");
CREATE UNIQUE INDEX "Appointment_bookingId_serviceId_key"
ON "Appointment"("bookingId", "serviceId");
CREATE INDEX "BookingConfirmationToken_bookingId_expiresAt_idx"
ON "BookingConfirmationToken"("bookingId", "expiresAt");

ALTER TABLE "Booking"
ADD CONSTRAINT "Booking_businessId_fkey"
FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Booking"
ADD CONSTRAINT "Booking_locationId_businessId_fkey"
FOREIGN KEY ("locationId", "businessId") REFERENCES "Location"("id", "businessId") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Booking"
ADD CONSTRAINT "Booking_clientId_businessId_fkey"
FOREIGN KEY ("clientId", "businessId") REFERENCES "Client"("id", "businessId") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Appointment"
ADD CONSTRAINT "Appointment_bookingId_businessId_locationId_fkey"
FOREIGN KEY ("bookingId", "businessId", "locationId") REFERENCES "Booking"("id", "businessId", "locationId") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "BookingConfirmationToken"
ADD CONSTRAINT "BookingConfirmationToken_bookingId_fkey"
FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "BookingConfirmationToken"
ADD CONSTRAINT "BookingConfirmationToken_exactly_one_parent_check"
CHECK (("appointmentId" IS NOT NULL) <> ("bookingId" IS NOT NULL));

ALTER TABLE "Appointment"
ADD CONSTRAINT "Appointment_booking_sequence_check"
CHECK (
  ("bookingId" IS NULL AND "bookingSequence" IS NULL)
  OR ("bookingId" IS NOT NULL AND "bookingSequence" IS NOT NULL AND "bookingSequence" >= 0)
);

ALTER TABLE "Booking"
ADD CONSTRAINT "Booking_time_check" CHECK ("endTime" > "startTime"),
ADD CONSTRAINT "Booking_totalPrice_check"
CHECK ("totalPrice" IS NULL OR "totalPrice" >= 0);
