CREATE INDEX "WorkerScheduleException_business_location_range_idx"
ON "WorkerScheduleException"("businessId", "locationId", "startsAt", "endsAt");
