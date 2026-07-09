ALTER TABLE "GeneratedAsset" ADD COLUMN "fileName" TEXT;
UPDATE "GeneratedAsset" SET "fileName" = "fileUrl" WHERE "fileName" IS NULL;
