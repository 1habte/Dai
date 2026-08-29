-- CreateEnum
CREATE TYPE "RunnerApplicationStatus" AS ENUM ('pending', 'approved', 'rejected');

-- AlterTable
ALTER TABLE "RunnerProfile" ADD COLUMN     "applicationStatus" "RunnerApplicationStatus" NOT NULL DEFAULT 'pending';
