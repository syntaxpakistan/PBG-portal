-- AlterTable
ALTER TABLE "ProviderProfile" ADD COLUMN "isPartner" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "ProviderProfile" ADD COLUMN "tabs" JSONB;

-- RenameTable: OrgAnnouncement -> OrgPost (keeps existing rows + key names in sync)
ALTER TABLE "OrgAnnouncement" RENAME TO "OrgPost";
ALTER TABLE "OrgPost" RENAME CONSTRAINT "OrgAnnouncement_pkey" TO "OrgPost_pkey";
ALTER INDEX "OrgAnnouncement_providerId_active_idx" RENAME TO "OrgPost_providerId_active_idx";
ALTER TABLE "OrgPost" RENAME CONSTRAINT "OrgAnnouncement_providerId_fkey" TO "OrgPost_providerId_fkey";

-- AlterTable — content-type + per-kind extras
ALTER TABLE "OrgPost" ADD COLUMN "kind" TEXT NOT NULL DEFAULT 'announcement';
ALTER TABLE "OrgPost" ADD COLUMN "eventDate" TIMESTAMP(3);
ALTER TABLE "OrgPost" ADD COLUMN "venue" TEXT;
ALTER TABLE "OrgPost" ADD COLUMN "regUrl" TEXT;
ALTER TABLE "OrgPost" ADD COLUMN "regDeadline" TIMESTAMP(3);
ALTER TABLE "OrgPost" ADD COLUMN "authors" TEXT;
ALTER TABLE "OrgPost" ADD COLUMN "journal" TEXT;
ALTER TABLE "OrgPost" ADD COLUMN "paperUrl" TEXT;
