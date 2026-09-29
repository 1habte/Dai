-- AlterTable
ALTER TABLE "EscrowTransaction" ADD COLUMN     "checkoutUrl" TEXT,
ALTER COLUMN "status" SET DEFAULT 'pending';

-- AlterTable
ALTER TABLE "RunnerPayout" ADD COLUMN     "transferFailedAt" TIMESTAMP(3),
ADD COLUMN     "transferReference" TEXT;

-- AlterTable
ALTER TABLE "RunnerProfile" ADD COLUMN     "bankAccountName" TEXT,
ADD COLUMN     "bankAccountNumber" TEXT,
ADD COLUMN     "bankCode" TEXT;

-- AlterTable
ALTER TABLE "ReceiptProof" ADD COLUMN     "chargeTxRef" TEXT,
ADD COLUMN     "chargeCheckoutUrl" TEXT,
ADD COLUMN     "chargeStatus" "EscrowStatus",
ADD COLUMN     "chargedAt" TIMESTAMP(3);

-- CreateIndex
CREATE UNIQUE INDEX "EscrowTransaction_providerReference_key" ON "EscrowTransaction"("providerReference");

-- CreateIndex
CREATE UNIQUE INDEX "ReceiptProof_chargeTxRef_key" ON "ReceiptProof"("chargeTxRef");
