-- CreateTable
CREATE TABLE "AssistantUsage" (
    "userId" UUID NOT NULL,
    "date" DATE NOT NULL,
    "questions" INTEGER NOT NULL,

    CONSTRAINT "AssistantUsage_pkey" PRIMARY KEY ("userId")
);

-- AddForeignKey
ALTER TABLE "AssistantUsage" ADD CONSTRAINT "AssistantUsage_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
