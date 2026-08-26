/*
  Warnings:

  - You are about to drop the `_ServiceWorkers` table. If the table is not empty, all the data it contains will be lost.
  - A unique constraint covering the columns `[workerId,startTime,endTime]` on the table `Appointment` will be added. If there are existing duplicate values, this will fail.

*/
-- DropForeignKey
ALTER TABLE "_ServiceWorkers" DROP CONSTRAINT "_ServiceWorkers_A_fkey";

-- DropForeignKey
ALTER TABLE "_ServiceWorkers" DROP CONSTRAINT "_ServiceWorkers_B_fkey";

-- AlterTable
ALTER TABLE "Appointment" ADD COLUMN     "price" DOUBLE PRECISION,
ADD COLUMN     "status" TEXT NOT NULL DEFAULT 'pending',
ALTER COLUMN "startTime" DROP DEFAULT,
ALTER COLUMN "endTime" DROP DEFAULT;

-- AlterTable
ALTER TABLE "Service" ADD COLUMN     "description" TEXT,
ADD COLUMN     "duration" INTEGER NOT NULL DEFAULT 60,
ADD COLUMN     "price" DOUBLE PRECISION NOT NULL DEFAULT 0;

-- DropTable
DROP TABLE "_ServiceWorkers";

-- CreateTable
CREATE TABLE "WorkerService" (
    "id" SERIAL NOT NULL,
    "workerId" INTEGER NOT NULL,
    "serviceId" INTEGER NOT NULL,
    "customDuration" INTEGER,

    CONSTRAINT "WorkerService_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WorkerAvailability" (
    "id" SERIAL NOT NULL,
    "workerId" INTEGER NOT NULL,
    "dayOfWeek" INTEGER NOT NULL,
    "startTime" TIMESTAMP(3),
    "endTime" TIMESTAMP(3),

    CONSTRAINT "WorkerAvailability_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "WorkerService_workerId_serviceId_key" ON "WorkerService"("workerId", "serviceId");

-- CreateIndex
CREATE UNIQUE INDEX "Appointment_workerId_startTime_endTime_key" ON "Appointment"("workerId", "startTime", "endTime");

-- AddForeignKey
ALTER TABLE "WorkerService" ADD CONSTRAINT "WorkerService_workerId_fkey" FOREIGN KEY ("workerId") REFERENCES "Worker"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorkerService" ADD CONSTRAINT "WorkerService_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "Service"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorkerAvailability" ADD CONSTRAINT "WorkerAvailability_workerId_fkey" FOREIGN KEY ("workerId") REFERENCES "Worker"("id") ON DELETE CASCADE ON UPDATE CASCADE;
