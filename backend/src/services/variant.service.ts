import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const VARIANT_SELECT = {
  id:            true,
  productId:     true,
  sku:           true,
  variantName:   true,
  stock:         true,
  purchasePrice: true,
  sellingPrice:  true,
  createdAt:     true,
  updatedAt:     true,
  attributes: {
    select: {
      variation: { select: { id: true, name: true } },
      value:     { select: { id: true, value: true } },
    },
  },
};

interface GenerateVariantsInput {
  productId:     string;
  baseSku:       string;
  purchasePrice: number;
  sellingPrice:  number;
  variationIds:  string[];
}

// ── Generate variants from cartesian product of variation values ───────────────
interface CreateVariantInput {
  productId:     string;
  sku:           string;
  barcode?:      string;
  variantName:   string;
  purchasePrice: number;
  sellingPrice:  number;
  stock:         number;
  status?:       string;
  attributes:    { variationId: string; valueId: string }[];
}

export async function createVariantService(input: CreateVariantInput) {
  const { productId, attributes, ...data } = input;

  // Check product exists
  const product = await prisma.product.findUnique({ where: { id: productId } });
  if (!product) throw new Error('Product not found');

  // Check SKU uniqueness
  const skuExists = await prisma.productVariant.findUnique({ where: { sku: data.sku } });
  if (skuExists) throw new Error('SKU already exists');

  // Validate all valueIds belong to the given variationIds
  for (const attr of attributes) {
    const value = await prisma.variationValue.findFirst({
      where: { id: attr.valueId, variationId: attr.variationId },
    });
    if (!value) throw new Error(`Invalid value ${attr.valueId} for variation ${attr.variationId}`);
  }

  // Build variantName from attribute values e.g. "Red / Small"
  const values = await prisma.variationValue.findMany({
    where: { id: { in: attributes.map((a) => a.valueId) } },
    select: { id: true, value: true },
  });
  const variantName = data.variantName ||
    attributes.map((a) => values.find((v) => v.id === a.valueId)?.value ?? '').join(' / ');

  const variant = await prisma.productVariant.create({
    data: {
      productId,
      ...data,
      variantName,
      attributes: {
        create: attributes.map((a) => ({
          variationId: a.variationId,
          valueId:     a.valueId,
        })),
      },
    },
    select: VARIANT_SELECT,
  });

  await recalculateProductStock(productId);
  return variant;
}

export async function deleteVariantService(id: string) {
  const variant = await prisma.productVariant.findUnique({ where: { id } });
  if (!variant) throw new Error('Variant not found');

  await prisma.productVariant.delete({ where: { id } });
  await recalculateProductStock(variant.productId);
  return { success: true };
}
export async function generateVariantsService(input: GenerateVariantsInput) {
  const { productId, baseSku, purchasePrice, sellingPrice, variationIds } = input;

  // Fetch all selected variations with their values
  const variations = await prisma.variation.findMany({
    where:  { id: { in: variationIds } },
    select: { id: true, name: true, values: { select: { id: true, value: true } } },
  });

  if (variations.length === 0) return [];

  // Build cartesian product of all value combinations
  const combinations = cartesian(variations.map((v) => v.values.map((val) => ({
    variationId: v.id,
    valueId:     val.id,
    value:       val.value,
  }))));

  // Delete existing variants for this product first
  await prisma.productVariant.deleteMany({ where: { productId } });

  // Create new variants
  const created = await Promise.all(
    combinations.map(async (combo, idx) => {
      const variantName = combo.map((c: any) => c.value).join(' / ');
      const variantSku  = `${baseSku}-${combo.map((c: any) => c.value.toUpperCase().slice(0, 3)).join('-')}`;

      return prisma.productVariant.create({
        data: {
          productId,
          sku:           variantSku,
          variantName,
          stock:         0,
          purchasePrice,
          sellingPrice,
          attributes: {
            create: combo.map((c: any) => ({
              variationId: c.variationId,
              valueId:     c.valueId,
            })),
          },
        },
        select: VARIANT_SELECT,
      });
    })
  );

  // Update product stock to sum of variants (0 initially)
  await prisma.product.update({
    where: { id: productId },
    data:  { stock: 0 },
  });

  return created;
}

// ── List variants for a product ────────────────────────────────────────────────

export async function listVariantsService(productId: string) {
  return prisma.productVariant.findMany({
    where:   { productId },
    select:  VARIANT_SELECT,
    orderBy: { variantName: 'asc' },
  });
}

// ── Update single variant ──────────────────────────────────────────────────────

export async function updateVariantService(
  id: string,
  data: { stock?: number; purchasePrice?: number; sellingPrice?: number; sku?: string }
) {
  const variant = await prisma.productVariant.findUnique({ where: { id } });
  if (!variant) throw new Error('Variant not found');

  if (data.sku && data.sku !== variant.sku) {
    const exists = await prisma.productVariant.findFirst({
      where: { sku: data.sku, NOT: { id } },
    });
    if (exists) throw new Error('SKU already exists');
  }

  const updated = await prisma.productVariant.update({
    where:  { id },
    data,
    select: VARIANT_SELECT,
  });

  // Recalculate product stock
  await recalculateProductStock(variant.productId);

  return updated;
}

// ── Adjust stock for a variant ─────────────────────────────────────────────────

export async function adjustVariantStockService(id: string, stock: number) {
  const variant = await prisma.productVariant.findUnique({ where: { id } });
  if (!variant) throw new Error('Variant not found');

  const updated = await prisma.productVariant.update({
    where:  { id },
    data:   { stock },
    select: VARIANT_SELECT,
  });

  await recalculateProductStock(variant.productId);
  return updated;
}

// ── Recalculate product.stock from sum of variant stocks ───────────────────────

export async function recalculateProductStock(productId: string) {
  const agg = await prisma.productVariant.aggregate({
    where:  { productId },
    _sum:   { stock: true },
  });
  await prisma.product.update({
    where: { id: productId },
    data:  { stock: agg._sum.stock ?? 0 },
  });
}

// ── Cartesian product helper ───────────────────────────────────────────────────

function cartesian(arrays: any[][]): any[][] {
  return arrays.reduce<any[][]>(
    (acc, curr) => acc.flatMap((a) => curr.map((b) => [...a, b])),
    [[]]
  );
}