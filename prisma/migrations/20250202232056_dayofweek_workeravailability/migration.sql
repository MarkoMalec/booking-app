/*
  Warnings:

  - You are about to drop the column `dayOfWeek` on the `WorkerAvailability` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "WorkerAvailability" DROP COLUMN "dayOfWeek",
ADD COLUMN     "daysOfWeek" INTEGER[];
