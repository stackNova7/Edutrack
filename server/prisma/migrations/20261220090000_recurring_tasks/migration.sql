-- CreateEnum
CREATE TYPE "RepeatUnit" AS ENUM ('week', 'month');

-- AlterTable
ALTER TABLE "Task" ADD COLUMN     "repeatDate" DATE,
ADD COLUMN     "repeatDays" "Weekday"[],
ADD COLUMN     "repeatMonthDay" INTEGER,
ADD COLUMN     "repeatUnit" "RepeatUnit",
ADD COLUMN     "repeatUntil" DATE,
ADD COLUMN     "repeatedFromId" UUID;

-- CreateIndex
CREATE UNIQUE INDEX "Task_repeatedFromId_key" ON "Task"("repeatedFromId");

-- AddForeignKey
ALTER TABLE "Task" ADD CONSTRAINT "Task_repeatedFromId_fkey" FOREIGN KEY ("repeatedFromId") REFERENCES "Task"("id") ON DELETE SET NULL ON UPDATE CASCADE;
