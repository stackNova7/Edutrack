-- CreateEnum
CREATE TYPE "AcademicItemType" AS ENUM ('assignment', 'exam', 'project', 'lab_record', 'practical');

-- CreateEnum
CREATE TYPE "AcademicStatus" AS ENUM ('todo', 'in_progress', 'submitted', 'completed');

-- CreateTable
CREATE TABLE "AcademicItem" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "subjectId" UUID,
    "type" "AcademicItemType" NOT NULL,
    "title" TEXT NOT NULL,
    "instructions" TEXT,
    "notes" TEXT,
    "status" "AcademicStatus" NOT NULL DEFAULT 'todo',
    "dueAt" TIMESTAMP(3),
    "dueHasTime" BOOLEAN NOT NULL DEFAULT false,
    "submittedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AcademicItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AcademicLink" (
    "id" UUID NOT NULL,
    "itemId" UUID NOT NULL,
    "title" TEXT,
    "url" TEXT NOT NULL,
    "position" INTEGER NOT NULL,

    CONSTRAINT "AcademicLink_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AcademicItem_userId_dueAt_idx" ON "AcademicItem"("userId", "dueAt");

-- CreateIndex
CREATE INDEX "AcademicItem_userId_status_idx" ON "AcademicItem"("userId", "status");

-- CreateIndex
CREATE INDEX "AcademicItem_subjectId_idx" ON "AcademicItem"("subjectId");

-- CreateIndex
CREATE INDEX "AcademicLink_itemId_position_idx" ON "AcademicLink"("itemId", "position");

-- AddForeignKey
ALTER TABLE "AcademicItem" ADD CONSTRAINT "AcademicItem_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AcademicItem" ADD CONSTRAINT "AcademicItem_subjectId_fkey" FOREIGN KEY ("subjectId") REFERENCES "Subject"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AcademicLink" ADD CONSTRAINT "AcademicLink_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "AcademicItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;
