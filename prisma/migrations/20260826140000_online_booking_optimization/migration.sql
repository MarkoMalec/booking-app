CREATE TYPE "OnlineBookingSlotMode" AS ENUM ('ALL', 'REDUCE_GAPS', 'ELIMINATE_GAPS');

ALTER TABLE "LocationSettings"
ADD COLUMN "onlineBookingSlotMode" "OnlineBookingSlotMode" NOT NULL DEFAULT 'ALL';

ALTER TABLE "Appointment"
ADD COLUMN "bookedWithAnyWorker" BOOLEAN NOT NULL DEFAULT false;
