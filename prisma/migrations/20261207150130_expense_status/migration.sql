-- CreateEnum
CREATE TYPE "ExpenseStatus" AS ENUM ('PAID', 'DUE', 'CANCELLED');

-- AlterTable
ALTER TABLE "ExpenseEntry" ADD COLUMN     "status" "ExpenseStatus" NOT NULL DEFAULT 'DUE';
