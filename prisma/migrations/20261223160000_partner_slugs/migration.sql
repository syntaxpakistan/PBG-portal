-- AlterTable
ALTER TABLE "ProviderProfile" ADD COLUMN "slug" TEXT;
ALTER TABLE "SupplierProfile" ADD COLUMN "slug" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "ProviderProfile_slug_key" ON "ProviderProfile"("slug");
CREATE UNIQUE INDEX "SupplierProfile_slug_key" ON "SupplierProfile"("slug");
