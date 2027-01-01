import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const VARIATION_SELECT = {
  id:        true,
  name:      true,
  createdAt: true,
  updatedAt: true,
  values: { select: { id: true, value: true } },
};

// ── Create ─────────────────────────────────────────────────────────────────────

export async function createVariationService(data: { name: string; values: string[] }) {
  const exists = await prisma.variation.findUnique({ where: { name: data.name } });
  if (exists) throw new Error('Variation already exists');

  return prisma.variation.create({
    data: {
      name:   data.name,
      values: { create: data.values.map((value) => ({ value })) },
    },
    select: VARIATION_SELECT,
  });
}

// ── List ───────────────────────────────────────────────────────────────────────

export async function listVariationsService() {
  return prisma.variation.findMany({
    orderBy: { name: 'asc' },
    select:  VARIATION_SELECT,
  });
}

// ── Get single ─────────────────────────────────────────────────────────────────

export async function getVariationService(id: string) {
  const variation = await prisma.variation.findUnique({
    where:  { id },
    select: VARIATION_SELECT,
  });
  if (!variation) throw new Error('Variation not found');
  return variation;
}

// ── Update ─────────────────────────────────────────────────────────────────────

export async function updateVariationService(
  id: string,
  data: { name?: string; values?: string[] }
) {
  if (data.name) {
    const exists = await prisma.variation.findFirst({
      where: { name: data.name, NOT: { id } },
    });
    if (exists) throw new Error('Variation already exists');
  }

  if (data.values) {
    // Replace all values
    await prisma.variationValue.deleteMany({ where: { variationId: id } });
    await prisma.variationValue.createMany({
      data: data.values.map((value) => ({ variationId: id, value })),
      skipDuplicates: true,
    });
  }

  return prisma.variation.update({
    where:  { id },
    data:   { ...(data.name && { name: data.name }) },
    select: VARIATION_SELECT,
  });
}

// ── Delete ─────────────────────────────────────────────────────────────────────

export async function deleteVariationService(id: string) {
  const variation = await prisma.variation.findUnique({ where: { id } });
  if (!variation) throw new Error('Variation not found');
  return prisma.variation.delete({ where: { id }, select: VARIATION_SELECT });
}