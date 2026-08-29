ALTER TABLE "LocationService"
ADD COLUMN "slotIntervalMinutes" INTEGER;

ALTER TABLE "LocationService"
ADD CONSTRAINT "LocationService_slot_interval_check"
CHECK ("slotIntervalMinutes" IS NULL OR "slotIntervalMinutes" BETWEEN 5 AND 120);

CREATE TABLE "WorkerLocationServiceSetting" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "locationId" TEXT NOT NULL,
    "workerId" INTEGER NOT NULL,
    "serviceId" INTEGER NOT NULL,
    "slotIntervalMinutes" INTEGER NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WorkerLocationServiceSetting_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "WorkerLocationServiceSetting_slot_interval_check"
        CHECK ("slotIntervalMinutes" BETWEEN 5 AND 120)
);

CREATE UNIQUE INDEX "WorkerLocationServiceSetting_locationId_workerId_serviceId_key"
ON "WorkerLocationServiceSetting"("locationId", "workerId", "serviceId");

CREATE INDEX "WorkerLocationServiceSetting_businessId_locationId_idx"
ON "WorkerLocationServiceSetting"("businessId", "locationId");

CREATE INDEX "WorkerLocationServiceSetting_workerId_serviceId_idx"
ON "WorkerLocationServiceSetting"("workerId", "serviceId");

ALTER TABLE "WorkerLocationServiceSetting"
ADD CONSTRAINT "WorkerLocationServiceSetting_businessId_fkey"
FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "WorkerLocationServiceSetting"
ADD CONSTRAINT "WorkerLocationServiceSetting_locationId_businessId_fkey"
FOREIGN KEY ("locationId", "businessId") REFERENCES "Location"("id", "businessId") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "WorkerLocationServiceSetting"
ADD CONSTRAINT "WorkerLocationServiceSetting_workerId_businessId_fkey"
FOREIGN KEY ("workerId", "businessId") REFERENCES "Worker"("id", "businessId") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "WorkerLocationServiceSetting"
ADD CONSTRAINT "WorkerLocationServiceSetting_locationId_serviceId_fkey"
FOREIGN KEY ("locationId", "serviceId") REFERENCES "LocationService"("locationId", "serviceId") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "WorkerLocationServiceSetting"
ADD CONSTRAINT "WorkerLocationServiceSetting_workerId_serviceId_fkey"
FOREIGN KEY ("workerId", "serviceId") REFERENCES "WorkerService"("workerId", "serviceId") ON DELETE CASCADE ON UPDATE CASCADE;
