-- AlterTable
ALTER TABLE "ProviderProfile" ADD COLUMN "tagline" TEXT;
ALTER TABLE "ProviderProfile" ADD COLUMN "coverKey" TEXT;
ALTER TABLE "ProviderProfile" ADD COLUMN "logoKey" TEXT;
ALTER TABLE "ProviderProfile" ADD COLUMN "address" TEXT;
ALTER TABLE "ProviderProfile" ADD COLUMN "publicEmail" TEXT;
ALTER TABLE "ProviderProfile" ADD COLUMN "publicPhone" TEXT;
ALTER TABLE "ProviderProfile" ADD COLUMN "facebookUrl" TEXT;
ALTER TABLE "ProviderProfile" ADD COLUMN "linkedinUrl" TEXT;
ALTER TABLE "ProviderProfile" ADD COLUMN "xUrl" TEXT;

-- CreateTable
CREATE TABLE "OrgAnnouncement" (
    "id" TEXT NOT NULL,
    "providerId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT,
    "imageKey" TEXT,
    "ctaLabel" TEXT,
    "ctaUrl" TEXT,
    "endsAt" TIMESTAMP(3),
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OrgAnnouncement_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "OrgAnnouncement_providerId_active_idx" ON "OrgAnnouncement"("providerId", "active");

-- AddForeignKey
ALTER TABLE "OrgAnnouncement" ADD CONSTRAINT "OrgAnnouncement_providerId_fkey" FOREIGN KEY ("providerId") REFERENCES "ProviderProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
