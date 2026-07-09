-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'EDITOR',
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "ApiConfig" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "baseUrl" TEXT NOT NULL,
    "apiKey" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "lastSyncAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "ImportLog" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "apiConfigId" TEXT,
    "status" TEXT NOT NULL,
    "message" TEXT,
    "productsSeen" INTEGER NOT NULL DEFAULT 0,
    "productsCreated" INTEGER NOT NULL DEFAULT 0,
    "productsUpdated" INTEGER NOT NULL DEFAULT 0,
    "productsSkipped" INTEGER NOT NULL DEFAULT 0,
    "startedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" DATETIME,
    CONSTRAINT "ImportLog_apiConfigId_fkey" FOREIGN KEY ("apiConfigId") REFERENCES "ApiConfig" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Product" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "externalId" TEXT,
    "articleNumber" TEXT,
    "barcode" TEXT,
    "sizeCode" TEXT,
    "sizeSequence" INTEGER,
    "price" DECIMAL,
    "stock" INTEGER,
    "modelName" TEXT NOT NULL,
    "webModel" TEXT,
    "color" TEXT,
    "colorCode" TEXT,
    "shaftWidth" TEXT,
    "category" TEXT,
    "brand" TEXT,
    "quality" TEXT,
    "season" TEXT,
    "segment" TEXT,
    "material" TEXT,
    "heelHeight" TEXT,
    "description" TEXT,
    "rawXmlData" TEXT,
    "groupId" TEXT,
    "subgroupId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Product_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "ProductGroup" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Product_subgroupId_fkey" FOREIGN KEY ("subgroupId") REFERENCES "ProductSubGroup" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ProductGroup" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "modelName" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "ProductSubGroup" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "groupId" TEXT NOT NULL,
    "shaftWidth" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "notes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "ProductSubGroup_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "ProductGroup" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "SizeMatrix" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "subgroupId" TEXT NOT NULL,
    "size" TEXT NOT NULL,
    "footLength" DECIMAL,
    "shaftWidthValue" DECIMAL,
    "calfWidth" DECIMAL,
    "shaftHeight" DECIMAL,
    "notes" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "SizeMatrix_subgroupId_fkey" FOREIGN KEY ("subgroupId") REFERENCES "ProductSubGroup" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ProductMedia" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "productId" TEXT,
    "subgroupId" TEXT,
    "type" TEXT NOT NULL,
    "fileUrl" TEXT NOT NULL,
    "caption" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "ProductMedia_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ProductMedia_subgroupId_fkey" FOREIGN KEY ("subgroupId") REFERENCES "ProductSubGroup" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "TemplateSetting" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "logoUrl" TEXT,
    "headerText" TEXT,
    "footerText" TEXT,
    "colors" TEXT,
    "typography" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "GeneratedAsset" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "subgroupId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "fileUrl" TEXT NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "generatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "GeneratedAsset_subgroupId_fkey" FOREIGN KEY ("subgroupId") REFERENCES "ProductSubGroup" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "Product_externalId_key" ON "Product"("externalId");

-- CreateIndex
CREATE UNIQUE INDEX "Product_barcode_key" ON "Product"("barcode");

-- CreateIndex
CREATE INDEX "Product_articleNumber_idx" ON "Product"("articleNumber");

-- CreateIndex
CREATE INDEX "Product_barcode_idx" ON "Product"("barcode");

-- CreateIndex
CREATE INDEX "Product_sizeCode_idx" ON "Product"("sizeCode");

-- CreateIndex
CREATE INDEX "Product_modelName_idx" ON "Product"("modelName");

-- CreateIndex
CREATE INDEX "Product_shaftWidth_idx" ON "Product"("shaftWidth");

-- CreateIndex
CREATE INDEX "Product_groupId_idx" ON "Product"("groupId");

-- CreateIndex
CREATE INDEX "Product_subgroupId_idx" ON "Product"("subgroupId");

-- CreateIndex
CREATE UNIQUE INDEX "ProductGroup_slug_key" ON "ProductGroup"("slug");

-- CreateIndex
CREATE INDEX "ProductGroup_modelName_idx" ON "ProductGroup"("modelName");

-- CreateIndex
CREATE INDEX "ProductSubGroup_groupId_idx" ON "ProductSubGroup"("groupId");

-- CreateIndex
CREATE UNIQUE INDEX "ProductSubGroup_groupId_shaftWidth_key" ON "ProductSubGroup"("groupId", "shaftWidth");

-- CreateIndex
CREATE INDEX "SizeMatrix_subgroupId_idx" ON "SizeMatrix"("subgroupId");

-- CreateIndex
CREATE UNIQUE INDEX "SizeMatrix_subgroupId_size_key" ON "SizeMatrix"("subgroupId", "size");

-- CreateIndex
CREATE INDEX "ProductMedia_productId_idx" ON "ProductMedia"("productId");

-- CreateIndex
CREATE INDEX "ProductMedia_subgroupId_idx" ON "ProductMedia"("subgroupId");

-- CreateIndex
CREATE INDEX "GeneratedAsset_subgroupId_idx" ON "GeneratedAsset"("subgroupId");

-- CreateIndex
CREATE INDEX "GeneratedAsset_type_idx" ON "GeneratedAsset"("type");
