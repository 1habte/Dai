-- CreateTable
CREATE TABLE "ErrandStatusEvent" (
    "id" TEXT NOT NULL,
    "errandId" TEXT NOT NULL,
    "status" "ErrandStatus" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ErrandStatusEvent_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "ErrandStatusEvent" ADD CONSTRAINT "ErrandStatusEvent_errandId_fkey" FOREIGN KEY ("errandId") REFERENCES "Errand"("id") ON DELETE CASCADE ON UPDATE CASCADE;
