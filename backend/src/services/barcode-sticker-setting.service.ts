import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const DEFAULT_SETTING = {
  name: 'Standard 38 × 25 mm',
  description: 'Current SHAASHOPY two-column product label',
  isDefault: true,
  labelWidthMm: 38,
  labelHeightMm: 25,
  columns: 2,
  barcodeHeightMm: 9,
  showBrand: true,
  showPrice: true,
  showSku: true,
  continuousFeed: true,
  topMarginIn: 0.1,
  leftMarginIn: 0.1,
  stickerWidthIn: 1.38,
  stickerHeightIn: 0.98,
  paperWidthIn: 3.35,
  paperHeightIn: 2.2,
  rowGapIn: 0.12,
  columnGapIn: 0.12,
  stickersPerSheet: 1,
};

export type BarcodeStickerSettingInput = Omit<typeof DEFAULT_SETTING, 'isDefault'>;

async function ensureDefault() {
  const current = await prisma.barcodeStickerSetting.findFirst({ where: { isDefault: true } });
  if (current) return current;
  return prisma.barcodeStickerSetting.create({ data: DEFAULT_SETTING });
}

export async function listBarcodeStickerSettings() {
  await ensureDefault();
  return prisma.barcodeStickerSetting.findMany({ orderBy: [{ isDefault: 'desc' }, { name: 'asc' }] });
}

export async function getActiveBarcodeStickerSetting() {
  return ensureDefault();
}

export async function createBarcodeStickerSetting(data: BarcodeStickerSettingInput) {
  return prisma.barcodeStickerSetting.create({ data: { ...data, description: data.description?.trim() || null } });
}

export async function updateBarcodeStickerSetting(id: string, data: Partial<BarcodeStickerSettingInput>) {
  return prisma.barcodeStickerSetting.update({
    where: { id },
    data: { ...data, ...(data.description !== undefined && { description: data.description?.trim() || null }) },
  });
}

export async function setDefaultBarcodeStickerSetting(id: string) {
  return prisma.$transaction(async (tx) => {
    await tx.barcodeStickerSetting.updateMany({ data: { isDefault: false } });
    return tx.barcodeStickerSetting.update({ where: { id }, data: { isDefault: true } });
  });
}

export async function deleteBarcodeStickerSetting(id: string) {
  const setting = await prisma.barcodeStickerSetting.findUnique({ where: { id } });
  if (!setting) throw new Error('Sticker setting not found');
  if (setting.isDefault) throw new Error('Set another default before deleting this setting');
  return prisma.barcodeStickerSetting.delete({ where: { id } });
}
