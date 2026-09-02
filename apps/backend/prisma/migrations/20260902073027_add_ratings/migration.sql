-- AlterTable
ALTER TABLE "Errand" ADD COLUMN     "customerRating" INTEGER;

-- AlterTable
ALTER TABLE "RunnerProfile" ADD COLUMN     "ratingCount" INTEGER NOT NULL DEFAULT 0;
