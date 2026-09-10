-- AlterTable
ALTER TABLE "RunnerPayout" ADD COLUMN "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- CreateTable
CREATE TABLE "RunnerOnlineSession" (
    "id" TEXT NOT NULL,
    "runnerId" TEXT NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endedAt" TIMESTAMP(3),

    CONSTRAINT "RunnerOnlineSession_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "RunnerOnlineSession" ADD CONSTRAINT "RunnerOnlineSession_runnerId_fkey" FOREIGN KEY ("runnerId") REFERENCES "RunnerProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
