-- AlterTable
ALTER TABLE "Errand" ADD COLUMN     "shareToken" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "Errand_shareToken_key" ON "Errand"("shareToken");

