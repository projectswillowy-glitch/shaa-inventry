CREATE TABLE "BarcodeStickerSetting" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "description" TEXT,
  "isDefault" BOOLEAN NOT NULL DEFAULT false,
  "labelWidthMm" INTEGER NOT NULL DEFAULT 38,
  "labelHeightMm" INTEGER NOT NULL DEFAULT 25,
  "columns" INTEGER NOT NULL DEFAULT 2,
  "barcodeHeightMm" INTEGER NOT NULL DEFAULT 9,
  "showBrand" BOOLEAN NOT NULL DEFAULT true,
  "showPrice" BOOLEAN NOT NULL DEFAULT true,
  "showSku" BOOLEAN NOT NULL DEFAULT true,
  "continuousFeed" BOOLEAN NOT NULL DEFAULT true,
  "topMarginIn" DOUBLE PRECISION NOT NULL DEFAULT 0.1,
  "leftMarginIn" DOUBLE PRECISION NOT NULL DEFAULT 0.1,
  "stickerWidthIn" DOUBLE PRECISION NOT NULL DEFAULT 1.38,
  "stickerHeightIn" DOUBLE PRECISION NOT NULL DEFAULT 0.98,
  "paperWidthIn" DOUBLE PRECISION NOT NULL DEFAULT 3.35,
  "paperHeightIn" DOUBLE PRECISION NOT NULL DEFAULT 2.2,
  "rowGapIn" DOUBLE PRECISION NOT NULL DEFAULT 0.12,
  "columnGapIn" DOUBLE PRECISION NOT NULL DEFAULT 0.12,
  "stickersPerSheet" INTEGER NOT NULL DEFAULT 1,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "BarcodeStickerSetting_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "BarcodeStickerSetting_name_key" ON "BarcodeStickerSetting"("name");
CREATE INDEX "BarcodeStickerSetting_isDefault_idx" ON "BarcodeStickerSetting"("isDefault");
