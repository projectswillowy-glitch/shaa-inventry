// src/services/purchase-return.service.ts
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

// ── Shared select shape ────────────────────────────────────────────────────────

const PURCHASE_RETURN_SELECT = {
  id:          true,
  returnNo:    true,
  returnDate:  true,
  purchaseId:  true,
  supplierId:  true,
  branchId:    true,
  totalAmount: true,
  createdAt:   true,
  updatedAt:   true,
  supplier: { select: { id: true, name: true, phone: true, email: true } },
  branch:   { select: { id: true, name: true } },
  purchase: { select: { id: true, purchaseNo: true } },
  items: {
    select: {
      id:               true,
      purchaseReturnId: true,
      productId:        true,
      quantity:         true,
      unitPrice:        true,
      total:            true,
      product:          { select: { id: true, productName: true, sku: true, unit: true } },
    },
  },
} as const;

// ── Types ──────────────────────────────────────────────────────────────────────

export interface CreatePurchaseReturnItemData {
  productId: string;
  quantity:  number;
  unitPrice: number;
  total:     number;
}

export interface CreatePurchaseReturnData {
  returnDate:  Date;
  purchaseId:  string;
  supplierId:  string;
  branchId:    string;
  items:       CreatePurchaseReturnItemData[];
}

export interface ListPurchaseReturnsParams {
  page?:  number;
  limit?: number;
  from?:  string;
  to?:    string;
}

// ── Counter helper ─────────────────────────────────────────────────────────────

async function generateReturnNo(): Promise<string> {
  const count = await prisma.purchaseReturn.count();
  return `PR-${new Date().getFullYear()}-${String(count + 1).padStart(3, '0')}`;
}

// ── CREATE ─────────────────────────────────────────────────────────────────────

export async function createPurchaseReturnService(data: CreatePurchaseReturnData) {
  const totalAmount = data.items.reduce((s, i) => s + i.total, 0);
  const returnNo    = await generateReturnNo();

  // Validate purchase exists
  const purchase = await prisma.purchase.findUnique({ where: { id: data.purchaseId } });
  if (!purchase) throw new Error('Purchase not found');

  const purchaseReturn = await prisma.purchaseReturn.create({
    data: {
      returnNo,
      returnDate:  data.returnDate,
      purchaseId:  data.purchaseId,
      supplierId:  data.supplierId,
      branchId:    data.branchId,
      totalAmount,
      items: {
        create: data.items.map(item => ({
          productId: item.productId,
          quantity:  item.quantity,
          unitPrice: item.unitPrice,
          total:     item.total,
        })),
      },
    },
    select: PURCHASE_RETURN_SELECT,
  });

  // Decrement product stock for returned items
  await Promise.all(
    data.items.map(item =>
      prisma.product.update({
        where: { id: item.productId },
        data:  { stock: { decrement: item.quantity } },
      })
    )
  );

  return purchaseReturn;
}

// ── LIST ───────────────────────────────────────────────────────────────────────

export async function listPurchaseReturnsService(params: ListPurchaseReturnsParams) {
  const page  = params.page  ?? 1;
  const limit = params.limit ?? 10;
  const skip  = (page - 1) * limit;

  const where: any = {};

  if (params.from || params.to) {
    where.returnDate = {};
    if (params.from) where.returnDate.gte = new Date(`${params.from}T00:00:00.000`);
    if (params.to)   where.returnDate.lte = new Date(`${params.to}T23:59:59.999`);
  }

  
  const [returns, totalCount, agg] = await Promise.all([
    prisma.purchaseReturn.findMany({
      where,
      skip,
      take:    limit,
      orderBy: { returnDate: 'desc' },
      select:  PURCHASE_RETURN_SELECT,
    }),
    prisma.purchaseReturn.count({ where }),
    prisma.purchaseReturn.aggregate({
      where,
      _sum: { totalAmount: true },
    }),
  ]);

  return {
    returns,
    metadata: {
      totalPages:  Math.ceil(totalCount / limit),
      totalCount,
      currentPage: page,
      hasNextPage: page < Math.ceil(totalCount / limit),
      hasPrevPage: page > 1,
    },
    totals: { totalAmount: Number(agg._sum.totalAmount ?? 0) },
  };
}

// ── GET BY ID ──────────────────────────────────────────────────────────────────

export async function getPurchaseReturnService(id: string) {
  const purchaseReturn = await prisma.purchaseReturn.findUnique({
    where:  { id },
    select: PURCHASE_RETURN_SELECT,
  });
  if (!purchaseReturn) throw new Error('Purchase return not found');
  return purchaseReturn;
}

// ── UPDATE ─────────────────────────────────────────────────────────────────────

export async function updatePurchaseReturnService(
  id: string,
  data: Partial<CreatePurchaseReturnData>,
) {
  const existing = await prisma.purchaseReturn.findUnique({
    where:   { id },
    include: { items: true },
  });
  if (!existing) throw new Error('Purchase return not found');

  // Add back old stock (reverting the return)
  await Promise.all(
    existing.items.map(item =>
      prisma.product.update({
        where: { id: item.productId },
        data:  { stock: { increment: item.quantity } },
      })
    )
  );

  const items       = data.items ?? existing.items.map(i => ({ ...i, unitPrice: Number(i.unitPrice), total: Number(i.total) }));
  const totalAmount = items.reduce((s, i) => s + i.total, 0);

  // Replace items
  await prisma.purchaseReturnItem.deleteMany({ where: { purchaseReturnId: id } });

  const purchaseReturn = await prisma.purchaseReturn.update({
    where: { id },
    data: {
      returnDate:  data.returnDate  ?? existing.returnDate,
      purchaseId:  data.purchaseId  ?? existing.purchaseId,
      supplierId:  data.supplierId  ?? existing.supplierId,
      branchId:    data.branchId    ?? existing.branchId,
      totalAmount,
      items: {
        create: items.map(item => ({
          productId: item.productId,
          quantity:  item.quantity,
          unitPrice: item.unitPrice,
          total:     item.total,
        })),
      },
    },
    select: PURCHASE_RETURN_SELECT,
  });

  // Decrement stock for new items
  await Promise.all(
    items.map(item =>
      prisma.product.update({
        where: { id: item.productId },
        data:  { stock: { decrement: item.quantity } },
      })
    )
  );

  return purchaseReturn;
}

// ── DELETE ─────────────────────────────────────────────────────────────────────

export async function deletePurchaseReturnService(id: string) {
  const existing = await prisma.purchaseReturn.findUnique({
    where:   { id },
    include: { items: true },
  });
  if (!existing) throw new Error('Purchase return not found');

  // Add back stock (reverting the return)
  await Promise.all(
    existing.items.map(item =>
      prisma.product.update({
        where: { id: item.productId },
        data:  { stock: { increment: item.quantity } },
      })
    )
  );

  return prisma.purchaseReturn.delete({ where: { id }, select: PURCHASE_RETURN_SELECT });
}