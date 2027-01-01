-- AlterTable
ALTER TABLE "Product" ADD COLUMN     "subBrandId" TEXT;

-- CreateTable
CREATE TABLE "SubBrand" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "brandId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SubBrand_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "SubBrand_brandId_idx" ON "SubBrand"("brandId");

-- CreateIndex
CREATE INDEX "SubBrand_name_idx" ON "SubBrand"("name");

-- CreateIndex
CREATE UNIQUE INDEX "SubBrand_brandId_name_key" ON "SubBrand"("brandId", "name");

-- CreateIndex
CREATE INDEX "Product_subBrandId_idx" ON "Product"("subBrandId");

-- AddForeignKey
ALTER TABLE "SubBrand" ADD CONSTRAINT "SubBrand_brandId_fkey" FOREIGN KEY ("brandId") REFERENCES "Brand"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Product" ADD CONSTRAINT "Product_subBrandId_fkey" FOREIGN KEY ("subBrandId") REFERENCES "SubBrand"("id") ON DELETE SET NULL ON UPDATE CASCADE;
