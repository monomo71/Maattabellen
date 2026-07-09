ALTER TABLE "GeneratedAsset" ADD COLUMN "deletedAt" DATETIME;
CREATE INDEX "GeneratedAsset_deletedAt_idx" ON "GeneratedAsset"("deletedAt");
