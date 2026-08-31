-- CreateTable
CREATE TABLE "PricingConfig" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "baseSourcingFeeEtb" DECIMAL(65,30) NOT NULL DEFAULT 60,
    "feePerKmEtb" DECIMAL(65,30) NOT NULL DEFAULT 10,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PricingConfig_pkey" PRIMARY KEY ("id")
);
