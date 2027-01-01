-- CreateEnum
CREATE TYPE "RefundMethod" AS ENUM ('ORIGINAL', 'CASH', 'CREDIT');

-- AlterTable
ALTER TABLE "SalesReturn" ADD COLUMN     "reason" TEXT,
ADD COLUMN     "refundMethod" "RefundMethod" NOT NULL DEFAULT 'ORIGINAL';
