import { PrismaClient } from '@prisma/client';
import { recalculateProductStock } from './variant.service';

const prisma = new PrismaClient();

// ── Types ──────────────────────────────────────────────────────────────────────

export type StockAdjustmentType = 'SET' | 'ADD' | 'SUBTRACT';

interface AdjustProductStockInput {
  productId: string;
  stock:     number;
  type?:     StockAdjustmentType; // default SET
}

interface AdjustVariantStockInput {
  variantId: string;
  stock:     number;
  type?:     StockAdjustmentType;
}

// ── Helpers ────────────────────────────────────────────────────────────────────

function computeNewStock(
  current: number,
  value:   number,
  type:    StockAdjustmentType,
): number {
  switch (type) {
    case 'ADD':      return current + value;
    case 'SUBTRACT': return Math.max(0, current - value);
    case 'SET':
    default:         return value;
  }
}

// ── Product stock (no variants) ────────────────────────────────────────────────

export async function adjustProductStockService(input: AdjustProductStockInput) {
  const { productId, stock, type = 'SET' } = input;

  const product = await prisma.product.findUnique({ where: { id: productId } });
  if (!product) throw new Error('Product not found');

  // Block direct stock update if product has variants
  const variantCount = await prisma.productVariant.count({ where: { productId } });
  if (variantCount > 0) {
    throw new Error('This product uses variants. Adjust stock per variant instead.');
  }

  const newStock = computeNewStock(product.stock, stock, type);

  return prisma.product.update({
    where:  { id: productId },
    data:   { stock: newStock },
    select: {
      id:          true,
      productName: true,
      sku:         true,
      stock:       true,
      unit:        true,
    },
  });
}

// ── Variant stock ──────────────────────────────────────────────────────────────

export async function adjustVariantStockService(input: AdjustVariantStockInput) {
  const { variantId, stock, type = 'SET' } = input;

  const variant = await prisma.productVariant.findUnique({ where: { id: variantId } });
  if (!variant) throw new Error('Variant not found');

  const newStock = computeNewStock(variant.stock, stock, type);

  const updated = await prisma.productVariant.update({
    where:  { id: variantId },
    data:   { stock: newStock },
    select: {
      id:          true,
      productId:   true,
      sku:         true,
      variantName: true,
      stock:       true,
      attributes: {
        select: {
          variation: { select: { id: true, name: true } },
          value:     { select: { id: true, value: true } },
        },
      },
    },
  });

  // Recalculate parent product stock
  await recalculateProductStock(variant.productId);

  return updated;
}

// ── Bulk variant stock (adjust all variants of a product at once) ──────────────

export async function bulkAdjustVariantStockService(
  productId: string,
  adjustments: { variantId: string; stock: number; type?: StockAdjustmentType }[]
) {
  const product = await prisma.product.findUnique({ where: { id: productId } });
  if (!product) throw new Error('Product not found');

  const results = await Promise.all(
    adjustments.map(({ variantId, stock, type = 'SET' }) =>
      adjustVariantStockService({ variantId, stock, type })
    )
  );

  return results;
}

// ── Get stock summary for a product ───────────────────────────────────────────

export async function getProductStockSummaryService(productId: string) {
  const product = await prisma.product.findUnique({
    where:  { id: productId },
    select: {
      id:          true,
      productName: true,
      sku:         true,
      stock:       true,
      unit:        true,
      variants: {
        select: {
          id:          true,
          sku:         true,
          variantName: true,
          stock:       true,
          purchasePrice: true,
          sellingPrice:  true,
          attributes: {
            select: {
              variation: { select: { id: true, name: true } },
              value:     { select: { id: true, value: true } },
            },
          },
        },
        orderBy: { variantName: 'asc' },
      },
    },
  });

  if (!product) throw new Error('Product not found');

  const hasVariants = product.variants.length > 0;
  const totalStock  = hasVariants
    ? product.variants.reduce((sum, v) => sum + v.stock, 0)
    : product.stock;

  return {
    product,
    hasVariants,
    totalStock,
    variantCount: product.variants.length,
  };
}

// ── List all products with stock info (for stock adjustment page) ──────────────

export async function listStockSummaryService(params: {
  branchId?: string;
  search?:   string;
  skip?:     number;
  take?:     number;
}) {
  const where: any = {};
  if (params.branchId) where.branchId = params.branchId;
  if (params.search) {
    where.OR = [
      { productName: { contains: params.search, mode: 'insensitive' } },
      { sku:         { contains: params.search, mode: 'insensitive' } },
    ];
  }

  const [products, total] = await Promise.all([
    prisma.product.findMany({
      where,
      skip:    params.skip ?? 0,
      take:    params.take ?? 50,
      orderBy: { productName: 'asc' },
      select: {
        id:          true,
        productName: true,
        sku:         true,
        stock:       true,
        unit:        true,
        brand:       { select: { id: true, name: true } },
        branch:      { select: { id: true, name: true } },
        variants: {
          select: {
            id:          true,
            sku:         true,
            variantName: true,
            stock:       true,
          },
          orderBy: { variantName: 'asc' },
        },
      },
    }),
    prisma.product.count({ where }),
  ]);

  return {
    products: products.map((p) => ({
      ...p,
      hasVariants: p.variants.length > 0,
      totalStock:  p.variants.length > 0
        ? p.variants.reduce((sum, v) => sum + v.stock, 0)
        : p.stock,
    })),
    total,
  };
}