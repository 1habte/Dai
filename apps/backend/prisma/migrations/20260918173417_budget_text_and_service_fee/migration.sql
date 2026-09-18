-- AlterTable
ALTER TABLE "Errand" ADD COLUMN     "serviceFeeEtb" DECIMAL(65,30) NOT NULL DEFAULT 0,
ALTER COLUMN "maxBudgetEtb" SET DATA TYPE TEXT;

-- AlterTable
ALTER TABLE "PricingConfig" ADD COLUMN     "serviceFeeEtb" DECIMAL(65,30) NOT NULL DEFAULT 0;
