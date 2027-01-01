// src/services/product.service.ts
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
export const RESERVED_BARCODE_SKU_MESSAGE = 'This numeric SKU range is reserved for product barcodes';
const RESERVED_BARCODE_SKU = /^8\d{7}$/;

function assertSkuOutsideBarcodeRange(sku: string) {
  if (RESERVED_BARCODE_SKU.test(sku.trim())) throw new Error(RESERVED_BARCODE_SKU_MESSAGE);
}

const PRODUCT_SELECT = {
  id:            true,
  productName:   true,
  sku:           true,
  barcode:       true,
  description:   true,
  unit:          true,
  stock:         true,
  purchasePrice: true,
  sellingPrice:  true,
    hsl:           true,   // ← add

  brandId:       true,
  subBrandId:    true,
    categoryId:    true,      // ← add

  branchId:      true,
  createdAt:     true,
  updatedAt:     true,
  brand:         { select: { id: true, name: true } },
  subBrand:      { select: { id: true, name: true } },
    category:      { select: { id: true, name: true } },  // ← add

  branch:        { select: { id: true, name: true } },
  variations: {
    select: {
      variation: {
        select: {
          id:     true,
          name:   true,
          values: { select: { id: true, value: true } },
        },
      },
    },
  },
};

// ── Types ──────────────────────────────────────────────────────────────────────

interface CreateProductData {
  productName:   string;
  sku:           string;
  description?:  string;
  unit:          string;
  stock:         number;
  purchasePrice: number;
  sellingPrice:  number;
    hsl?:          string;   // ← add

  brandId:       string;
  subBrandId?:   string;
    categoryId?:   string;   // ← add

  branchId:      string;
  variationIds?: string[];
}

interface UpdateProductData extends Partial<Omit<CreateProductData, 'sku'>> {
  sku?: string;
}

interface ListProductsParams {
  skip?:      number;
  take?:      number;
  branchId?:  string;
  brandId?:   string;
  subBrandId?: string;
  search?:    string;
}

// ── Create ─────────────────────────────────────────────────────────────────────

export async function createProductService(data: CreateProductData) {
  assertSkuOutsideBarcodeRange(data.sku);
  const exists = await prisma.product.findUnique({ where: { sku: data.sku } });
  if (exists) throw new Error('SKU already exists');

  const { variationIds = [], ...productData } = data;

  const product = await prisma.product.create({
    data: {
      ...productData,
      variations: variationIds.length
        ? { create: variationIds.map((variationId) => ({ variationId })) }
        : undefined,
    },
    select: PRODUCT_SELECT,
  });

  return product;
}

// ── List ───────────────────────────────────────────────────────────────────────

export async function listProductsService(params: ListProductsParams) {
  const where: any = {};

  if (params.branchId)   where.branchId   = params.branchId;
  if (params.brandId)    where.brandId    = params.brandId;
  if (params.subBrandId) where.subBrandId = params.subBrandId;
  if (params.search) {
    where.OR = [
      { productName: { contains: params.search, mode: 'insensitive' } },
      { sku:         { contains: params.search, mode: 'insensitive' } },
    ];
  }

  const [products, total, stockAgg] = await Promise.all([
    prisma.product.findMany({
      where,
      skip:    params.skip ?? 0,
      take:    params.take ?? 10,
      orderBy: { createdAt: 'desc' },
      select:  PRODUCT_SELECT,
    }),
    prisma.product.count({ where }),
    prisma.product.aggregate({ where, _sum: { stock: true } }),
  ]);

  return {
    products,
    total,
    totalStock: stockAgg._sum.stock ?? 0,
  };
}

// ── Get single ─────────────────────────────────────────────────────────────────

export async function getProductService(id: string) {
  const product = await prisma.product.findUnique({
    where:  { id },
    select: PRODUCT_SELECT,
  });
  if (!product) throw new Error('Product not found');
  return product;
}

// ── Update ─────────────────────────────────────────────────────────────────────

export async function updateProductService(id: string, data: UpdateProductData) {
  const { variationIds, barcode: _barcode, ...productData } =
    data as UpdateProductData & { barcode?: unknown };

  // SKU uniqueness check (excluding current product)
  if (productData.sku) {
    if (RESERVED_BARCODE_SKU.test(productData.sku.trim())) {
      const current = await prisma.product.findUnique({ where: { id }, select: { sku: true } });
      if (current?.sku !== productData.sku) assertSkuOutsideBarcodeRange(productData.sku);
    }
    const exists = await prisma.product.findFirst({
      where: { sku: productData.sku, NOT: { id } },
    });
    if (exists) throw new Error('SKU already exists');
  }

  // Update product fields
  const product = await prisma.product.update({
    where: { id },
    data:  productData,
    select: PRODUCT_SELECT,
  });

  // Sync variations if provided
  if (Array.isArray(variationIds)) {
    await prisma.productVariation.deleteMany({ where: { productId: id } });
    if (variationIds.length) {
      await prisma.productVariation.createMany({
        data: variationIds.map((variationId: string) => ({ productId: id, variationId })),
        skipDuplicates: true,
      });
    }
  }

  return prisma.product.findUnique({ where: { id }, select: PRODUCT_SELECT });
}

// ── Delete ─────────────────────────────────────────────────────────────────────

export async function deleteProductService(id: string) {
  const product = await prisma.product.findUnique({ where: { id } });
  if (!product) throw new Error('Product not found');

  return prisma.product.delete({ where: { id }, select: PRODUCT_SELECT });
}

// ── Dropdown list ──────────────────────────────────────────────────────────────

export async function getProductDropdownService(branchId?: string, forPos = false) {
  return prisma.product.findMany({
    where:   branchId ? { branchId } : undefined,
    select:  {
      id:            true,
      productName:   true,
      sku:           true,
      barcode:       true,
      purchasePrice: true,
      sellingPrice:  true,
      stock:         true,
      unit:          true,
      brandId:       true,
      subBrandId:    true,
      brand:    { select: { id: true, name: true } },
      subBrand: { select: { id: true, name: true } },
    },
    orderBy: { productName: 'asc' },
    take:    forPos ? undefined : 500,
  });
}
