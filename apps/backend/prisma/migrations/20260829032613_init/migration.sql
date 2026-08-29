-- CreateEnum
CREATE TYPE "Role" AS ENUM ('customer', 'runner', 'admin', 'dispatcher');

-- CreateEnum
CREATE TYPE "VehicleType" AS ENUM ('motorbike', 'bicycle', 'on_foot', 'car');

-- CreateEnum
CREATE TYPE "ErrandType" AS ENUM ('custom_procurement', 'forgotten_essentials', 'parcel_transport', 'document_service', 'queue_holding', 'service_dropoff', 'multi_stop');

-- CreateEnum
CREATE TYPE "ErrandStatus" AS ENUM ('requested', 'escrow_held', 'runner_assigned', 'sourcing', 'awaiting_customer_approval', 'purchased', 'en_route', 'delivered', 'completed', 'cancelled', 'disputed');

-- CreateEnum
CREATE TYPE "InputKind" AS ENUM ('text', 'voice_note', 'photo', 'pdf');

-- CreateEnum
CREATE TYPE "StopType" AS ENUM ('pickup', 'dropoff', 'service_location');

-- CreateEnum
CREATE TYPE "EscrowStatus" AS ENUM ('held', 'released', 'refunded', 'partially_refunded');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "fullName" TEXT,
    "phone" TEXT NOT NULL,
    "email" TEXT,
    "role" "Role" NOT NULL,
    "walletBalanceEtb" DECIMAL(65,30) NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RunnerProfile" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "isOnline" BOOLEAN NOT NULL DEFAULT false,
    "rating" DOUBLE PRECISION NOT NULL DEFAULT 5.0,
    "floatBalanceEtb" DECIMAL(65,30) NOT NULL DEFAULT 0,
    "currentLat" DOUBLE PRECISION,
    "currentLng" DOUBLE PRECISION,
    "vehicleType" "VehicleType" NOT NULL,

    CONSTRAINT "RunnerProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Errand" (
    "id" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "runnerId" TEXT,
    "type" "ErrandType" NOT NULL,
    "status" "ErrandStatus" NOT NULL DEFAULT 'requested',
    "maxBudgetEtb" DECIMAL(65,30),
    "baseSourcingFeeEtb" DECIMAL(65,30) NOT NULL DEFAULT 0,
    "distanceFeeEtb" DECIMAL(65,30) NOT NULL DEFAULT 0,
    "waitTimeFeeEtb" DECIMAL(65,30),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Errand_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ErrandInput" (
    "id" TEXT NOT NULL,
    "errandId" TEXT NOT NULL,
    "kind" "InputKind" NOT NULL,
    "content" TEXT NOT NULL,

    CONSTRAINT "ErrandInput_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ErrandStop" (
    "id" TEXT NOT NULL,
    "errandId" TEXT NOT NULL,
    "order" INTEGER NOT NULL,
    "type" "StopType" NOT NULL,
    "lat" DOUBLE PRECISION NOT NULL,
    "lng" DOUBLE PRECISION NOT NULL,
    "label" TEXT,
    "contactName" TEXT,
    "contactPhone" TEXT,
    "handoffCode" TEXT,
    "completedAt" TIMESTAMP(3),

    CONSTRAINT "ErrandStop_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReceiptProof" (
    "id" TEXT NOT NULL,
    "errandId" TEXT NOT NULL,
    "photoUrl" TEXT NOT NULL,
    "declaredAmountEtb" DECIMAL(65,30) NOT NULL,
    "uploadedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "approvedByCustomer" BOOLEAN NOT NULL DEFAULT false,
    "approvedAt" TIMESTAMP(3),

    CONSTRAINT "ReceiptProof_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EscrowTransaction" (
    "id" TEXT NOT NULL,
    "errandId" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "provider" TEXT NOT NULL DEFAULT 'chapa',
    "providerReference" TEXT NOT NULL,
    "amountHeldEtb" DECIMAL(65,30) NOT NULL,
    "amountReleasedEtb" DECIMAL(65,30),
    "status" "EscrowStatus" NOT NULL DEFAULT 'held',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "releasedAt" TIMESTAMP(3),

    CONSTRAINT "EscrowTransaction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RunnerPayout" (
    "id" TEXT NOT NULL,
    "runnerId" TEXT NOT NULL,
    "errandId" TEXT NOT NULL,
    "amountEtb" DECIMAL(65,30) NOT NULL,
    "settledAt" TIMESTAMP(3),

    CONSTRAINT "RunnerPayout_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ChatMessage" (
    "id" TEXT NOT NULL,
    "errandId" TEXT NOT NULL,
    "senderId" TEXT NOT NULL,
    "senderRole" TEXT NOT NULL,
    "text" TEXT,
    "attachmentUrl" TEXT,
    "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ChatMessage_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_phone_key" ON "User"("phone");

-- CreateIndex
CREATE UNIQUE INDEX "RunnerProfile_userId_key" ON "RunnerProfile"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "ReceiptProof_errandId_key" ON "ReceiptProof"("errandId");

-- CreateIndex
CREATE UNIQUE INDEX "EscrowTransaction_errandId_key" ON "EscrowTransaction"("errandId");

-- CreateIndex
CREATE UNIQUE INDEX "RunnerPayout_errandId_key" ON "RunnerPayout"("errandId");

-- AddForeignKey
ALTER TABLE "RunnerProfile" ADD CONSTRAINT "RunnerProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Errand" ADD CONSTRAINT "Errand_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Errand" ADD CONSTRAINT "Errand_runnerId_fkey" FOREIGN KEY ("runnerId") REFERENCES "RunnerProfile"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ErrandInput" ADD CONSTRAINT "ErrandInput_errandId_fkey" FOREIGN KEY ("errandId") REFERENCES "Errand"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ErrandStop" ADD CONSTRAINT "ErrandStop_errandId_fkey" FOREIGN KEY ("errandId") REFERENCES "Errand"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReceiptProof" ADD CONSTRAINT "ReceiptProof_errandId_fkey" FOREIGN KEY ("errandId") REFERENCES "Errand"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EscrowTransaction" ADD CONSTRAINT "EscrowTransaction_errandId_fkey" FOREIGN KEY ("errandId") REFERENCES "Errand"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RunnerPayout" ADD CONSTRAINT "RunnerPayout_runnerId_fkey" FOREIGN KEY ("runnerId") REFERENCES "RunnerProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RunnerPayout" ADD CONSTRAINT "RunnerPayout_errandId_fkey" FOREIGN KEY ("errandId") REFERENCES "Errand"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChatMessage" ADD CONSTRAINT "ChatMessage_errandId_fkey" FOREIGN KEY ("errandId") REFERENCES "Errand"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChatMessage" ADD CONSTRAINT "ChatMessage_senderId_fkey" FOREIGN KEY ("senderId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
