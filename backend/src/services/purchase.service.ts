// src/services/purchase.service.ts
import { PrismaClient, PaymentMethod, PaymentStatus } from '@prisma/client';

const prisma = new PrismaClient();

// ── Shared select shape ────────────────────────────────────────────────────────

const PURCHASE_SELECT = {
  id:            true,
  purchaseNo:    true,
  purchaseDate:  true,
  supplierId:    true,
  branchId:      true,
  totalAmount:   true,
  paymentStatus: true,
  paymentDue:    true,
  createdAt:     true,
  updatedAt:     true,
  supplier: { select: { id: true, name: true, phone: true, email: true, openingBalance: true } },
  branch:   { select: { id: true, name: true } },
  items: {
    select: {
      id:        true,
      productId: true,
      quantity:  true,
      unitPrice: true,
      total:     true,
      product: {
        select: {
          id:          true,
          productName: true,
          sku:         true,
          unit:        true,
          // ← added: needed so the purchase report can filter by brand / sub-brand
          brandId:     true,
          subBrandId:  true,
        },
      },
    },
  },
  payments: {
    select: {
      id:            true,
      purchaseId:    true,
      amount:        true,
      paidOn:        true,
      paymentMethod: true,
      paymentNote:   true,
      dueDate:       true,
    },
  },
} as const;

// ── Types ──────────────────────────────────────────────────────────────────────

export interface CreatePurchaseItemData {
  productId: string;
  quantity:  number;
  unitPrice: number;
  total:     number;
}

export interface CreatePurchasePaymentData {
  amount:        number;
  paidOn:        Date;
  paymentMethod: string;
  paymentNote?:  string | null;
  dueDate?:      Date | null;
}

export interface CreatePurchaseData {
  purchaseDate:    Date;
  supplierId:      string;
  branchId:        string;
  items:           CreatePurchaseItemData[];
  payments:        CreatePurchasePaymentData[];
  /**
   * Total payable as computed by the frontend:
   *   totalPayable = supplierOpeningBalance + grandTotal
   * When provided, paymentDue is derived from this value rather than
   * grandTotal alone, so the opening balance is correctly factored in.
   */
  totalPayable?:   number;
}

export interface ListPurchasesParams {
  page?:       number;
  limit?:      number;
  from?:       string;
  to?:         string;
  branchId?:   string;   // ← added: server-side branch filter (used by the report)
  supplierId?: string;   // ← added: server-side supplier filter (used by the report)
}

// ── Counter helper ─────────────────────────────────────────────────────────────

async function generatePurchaseNo(): Promise<string> {
  const count = await prisma.purchase.count();
  return `PO-${new Date().getFullYear()}-${String(count + 1).padStart(3, '0')}`;
}

// ── Normalize PaymentMethod enum ───────────────────────────────────────────────

function toPaymentMethod(raw: string): PaymentMethod {
  const map: Record<string, PaymentMethod> = {
    cash:          'CASH',
    card:          'CARD',
    upi:           'UPI',
    cheque:        'CHEQUE',
    bank:          'BANK_TRANSFER',
    bank_transfer: 'BANK_TRANSFER',
    other:         'OTHER',
  };
  const resolved = map[raw.toLowerCase()];
  if (!resolved) throw new Error(`Invalid payment method: ${raw}`);
  return resolved;
}

// ── Derive PaymentStatus ───────────────────────────────────────────────────────

function derivePaymentStatus(totalPayable: number, paidAmount: number): PaymentStatus {
  const due = totalPayable - paidAmount;
  if (due <= 0)       return 'PAID';
  if (paidAmount > 0) return 'PARTIAL';
  return 'PENDING';
}

// ── CREATE ─────────────────────────────────────────────────────────────────────

export async function createPurchaseService(data: CreatePurchaseData) {
  const grandTotal = data.items.reduce((s, i) => s + i.total, 0);
  const paidAmount = data.payments
    .filter(p => p.amount > 0)
    .reduce((s, p) => s + p.amount, 0);

  // If the frontend passed an explicit totalPayable (openingBalance + grandTotal),
  // use it directly. Otherwise fall back to grandTotal alone (safe default).
  const totalPayable  = (data.totalPayable != null && data.totalPayable > 0)
    ? data.totalPayable
    : grandTotal;

  const paymentDue    = Math.max(0, totalPayable - paidAmount);
  const purchaseNo    = await generatePurchaseNo();
  const paymentStatus = derivePaymentStatus(totalPayable, paidAmount);

  const purchase = await prisma.purchase.create({
    data: {
      purchaseNo,
      purchaseDate:  data.purchaseDate,
      supplierId:    data.supplierId,
      branchId:      data.branchId,
      // totalAmount stores the merchandise grand total (no opening balance)
      // so the purchase list totals remain meaningful.
      totalAmount:   grandTotal,
      paymentStatus,
      // paymentDue reflects the full obligation: opening balance + items - paid
      paymentDue,
      items: {
        create: data.items.map(item => ({
          productId: item.productId,
          quantity:  item.quantity,
          unitPrice: item.unitPrice,
          total:     item.total,
        })),
      },
      payments: {
        create: data.payments
          .filter(p => p.amount > 0)
          .map(p => ({
            amount:        p.amount,
            paidOn:        p.paidOn,
            paymentMethod: toPaymentMethod(p.paymentMethod),
            paymentNote:   p.paymentNote ?? null,
            dueDate:       p.dueDate ?? null,
          })),
      },
    },
    select: PURCHASE_SELECT,
  });

  // Increment product stock for received items
  await Promise.all(
    data.items.map(item =>
      prisma.product.update({
        where: { id: item.productId },
        data:  { stock: { increment: item.quantity }, purchasePrice: item.unitPrice },
      })
    )
  );

  return purchase;
}

// ── LIST ───────────────────────────────────────────────────────────────────────

export async function listPurchasesService(params: ListPurchasesParams) {
  const page  = params.page  ?? 1;
  const limit = params.limit ?? 10;
  const skip  = (page - 1) * limit;

  const where: any = {};

  if (params.from || params.to) {
    where.purchaseDate = {};
    if (params.from) where.purchaseDate.gte = new Date(`${params.from}T00:00:00.000`);
    if (params.to)   where.purchaseDate.lte = new Date(`${params.to}T23:59:59.999`);
  }

  // ← added: server-side branch / supplier filters (mirrors the sales list)
  if (params.branchId)   where.branchId   = params.branchId;
  if (params.supplierId) where.supplierId = params.supplierId;

  const [purchases, totalCount, agg, paymentsAgg] = await Promise.all([
    prisma.purchase.findMany({
      where,
      skip,
      take:    limit,
      orderBy: { purchaseDate: 'desc' },
      select:  PURCHASE_SELECT,
    }),
    prisma.purchase.count({ where }),
    prisma.purchase.aggregate({
      where,
      _sum: { totalAmount: true, paymentDue: true },
    }),
    // FIX: sum actual payment records directly — the old formula
    // paidAmount = totalAmount - paymentDue was wrong because
    // paymentDue includes openingBalance but totalAmount does not
    prisma.purchasePayment.aggregate({
      where: Object.keys(where).length > 0
        ? { purchase: where }
        : undefined,
      _sum: { amount: true },
    }),
  ]);

  const totalAmount = Number(agg._sum.totalAmount ?? 0);
  const dueAmount   = Number(agg._sum.paymentDue  ?? 0);
  const paidAmount  = Number(paymentsAgg._sum.amount ?? 0);

  return {
    purchases,
    metadata: {
      totalPages:  Math.ceil(totalCount / limit),
      totalCount,
      currentPage: page,
      hasNextPage: page < Math.ceil(totalCount / limit),
      hasPrevPage: page > 1,
    },
    totals: { totalAmount, dueAmount, paidAmount },
  };
}

// ── GET BY ID ──────────────────────────────────────────────────────────────────

export async function getPurchaseService(id: string) {
  const purchase = await prisma.purchase.findUnique({
    where:  { id },
    select: PURCHASE_SELECT,
  });
  if (!purchase) throw new Error('Purchase not found');
  return purchase;
}

// ── UPDATE ─────────────────────────────────────────────────────────────────────

export async function updatePurchaseService(
  id: string,
  data: Partial<CreatePurchaseData>,
) {
  const existing = await prisma.purchase.findUnique({ where: { id } });
  if (!existing) throw new Error('Purchase not found');

  // Reverse old stock
  const oldItems = await prisma.purchaseItem.findMany({ where: { purchaseId: id } });
  await Promise.all(
    oldItems.map(item =>
      prisma.product.update({
        where: { id: item.productId },
        data:  { stock: { decrement: item.quantity } },
      })
    )
  );

  const items    = data.items    ?? oldItems.map(i => ({
    ...i,
    unitPrice: Number(i.unitPrice),
    total:     Number(i.total),
  }));
  const payments = data.payments ?? [];

  const grandTotal    = items.reduce((s, i) => s + i.total, 0);
  const paidAmount    = payments.filter(p => p.amount > 0).reduce((s, p) => s + p.amount, 0);

  // Honour the explicit totalPayable if supplied (carries supplier opening balance)
  const totalPayable  = (data.totalPayable != null && data.totalPayable > 0)
    ? data.totalPayable
    : grandTotal;

  const paymentDue    = Math.max(0, totalPayable - paidAmount);
  const paymentStatus = derivePaymentStatus(totalPayable, paidAmount);

  await prisma.purchaseItem.deleteMany({ where: { purchaseId: id } });
  await prisma.purchasePayment.deleteMany({ where: { purchaseId: id } });

  const purchase = await prisma.purchase.update({
    where: { id },
    data: {
      purchaseDate:  data.purchaseDate ?? existing.purchaseDate,
      supplierId:    data.supplierId   ?? existing.supplierId,
      branchId:      data.branchId     ?? existing.branchId,
      totalAmount:   grandTotal,
      paymentStatus,
      paymentDue,
      items: {
        create: items.map(item => ({
          productId: item.productId,
          quantity:  item.quantity,
          unitPrice: item.unitPrice,
          total:     item.total,
        })),
      },
      payments: {
        create: payments
          .filter(p => p.amount > 0)
          .map(p => ({
            amount:        p.amount,
            paidOn:        p.paidOn,
            paymentMethod: toPaymentMethod(p.paymentMethod),
            paymentNote:   p.paymentNote ?? null,
            dueDate:       p.dueDate ?? null,
          })),
      },
    },
    select: PURCHASE_SELECT,
  });

  await Promise.all(
    items.map(item =>
      prisma.product.update({
        where: { id: item.productId },
        data:  { stock: { increment: item.quantity }, purchasePrice: item.unitPrice },
      })
    )
  );

  return purchase;
}

// ── DELETE ─────────────────────────────────────────────────────────────────────

export async function deletePurchaseService(id: string) {
  const purchase = await prisma.purchase.findUnique({
    where:   { id },
    include: { items: true },
  });
  if (!purchase) throw new Error('Purchase not found');

  await Promise.all(
    purchase.items.map(item =>
      prisma.product.update({
        where: { id: item.productId },
        data:  { stock: { decrement: item.quantity } },
      })
    )
  );

  return prisma.purchase.delete({ where: { id }, select: PURCHASE_SELECT });
}