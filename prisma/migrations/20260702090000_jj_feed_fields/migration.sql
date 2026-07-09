-- Product feed fields from the JJ Footwear item API.
DROP INDEX IF EXISTS "Product_articleNumber_key";

ALTER TABLE "Product" ADD COLUMN "barcode" TEXT;
ALTER TABLE "Product" ADD COLUMN "sizeCode" TEXT;
ALTER TABLE "Product" ADD COLUMN "sizeSequence" INTEGER;
ALTER TABLE "Product" ADD COLUMN "price" DECIMAL;
ALTER TABLE "Product" ADD COLUMN "stock" INTEGER;
ALTER TABLE "Product" ADD COLUMN "webModel" TEXT;
ALTER TABLE "Product" ADD COLUMN "colorCode" TEXT;
ALTER TABLE "Product" ADD COLUMN "quality" TEXT;
ALTER TABLE "Product" ADD COLUMN "season" TEXT;
ALTER TABLE "Product" ADD COLUMN "segment" TEXT;
ALTER TABLE "Product" ADD COLUMN "material" TEXT;
ALTER TABLE "Product" ADD COLUMN "heelHeight" TEXT;

CREATE UNIQUE INDEX "Product_barcode_key" ON "Product"("barcode");
CREATE INDEX "Product_articleNumber_idx" ON "Product"("articleNumber");
CREATE INDEX "Product_barcode_idx" ON "Product"("barcode");
CREATE INDEX "Product_sizeCode_idx" ON "Product"("sizeCode");

