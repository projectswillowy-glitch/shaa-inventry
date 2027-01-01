// src/services/sales.service.ts
import { PrismaClient, PaymentStatus, PaymentMethod, Prisma } from '@prisma/client';

const prisma = new PrismaClient();

// ── Helpers ────────────────────────────────────────────────────────────────────

function toPaymentStatus(due: number, paid: number): PaymentStatus {
  if (due <= 0)  return PaymentStatus.PAID;
  if (paid > 0)  return PaymentStatus.PARTIAL;
  return PaymentStatus.PENDING;
}

function toPaymentMethod(raw: string): PaymentMethod {
  const map: Record<string, PaymentMethod> = {
    cash:          PaymentMethod.CASH,
    card:          PaymentMethod.CARD,
    upi:           PaymentMethod.UPI,
    cheque:        PaymentMethod.CHEQUE,
    bank:          PaymentMethod.BANK_TRANSFER,
    bank_transfer: PaymentMethod.BANK_TRANSFER,
    other:         PaymentMethod.OTHER,
  };
  return map[String(raw).toLowerCase()] ?? PaymentMethod.OTHER;
}

async function generateInvoiceNo(): Promise<string> {
  const year  = new Date().getFullYear();
  const count = await prisma.sale.count();
  return `INV-${year}-${String(count + 1).padStart(4, '0')}-${Date.now().toString(36).toUpperCase()}`;
}

// ── Validate FK references before the transaction ─────────────────────────────

async function validateRefs(
  customerId: string,
  branchId: string,
  items: SaleItemInput[],
  salesmanId?: string | null,
) {
  const [customer, branch, salesman] = await Promise.all([
    prisma.customer.findUnique({ where: { id: customerId }, select: { id: true } }),
    prisma.branch.findUnique  ({ where: { id: branchId   }, select: { id: true } }),
    salesmanId
      ? prisma.user.findUnique({ where: { id: salesmanId }, select: { id: true } })
      : Promise.resolve(null),
  ]);

  if (!customer) {
    throw new Error(`Customer not found: "${customerId}". Make sure the customer exists in the database.`);
  }
  if (!branch) {
    throw new Error(`Branch not found: "${branchId}". Make sure the branch ID is valid.`);
  }
  if (salesmanId && !salesman) {
    throw new Error(`Salesman not found: "${salesmanId}".`);
  }

  const productIds = [...new Set(items.map((i) => i.productId))];
  const foundProds = await prisma.product.findMany({
    where:  { id: { in: productIds } },
    select: { id: true },
  });
  const foundIds = new Set(foundProds.map((p) => p.id));
  const missing  = productIds.filter((id) => !foundIds.has(id));

  if (missing.length) {
    throw new Error(`Product(s) not found: ${missing.join(', ')}`);
  }
}

// ── Prisma select shape ────────────────────────────────────────────────────────

const SALE_SELECT = {
  id:            true,
  invoiceNo:     true,
  salesDate:     true,
  customerId:    true,
  branchId:      true,
    salesmanId:    true,                            // ← add

  grandTotal:    true,
  paymentStatus: true,
  paymentDue:    true,
  createdAt:     true,
  updatedAt:     true,
  customer: { select: { id: true, name: true, email: true, phone: true, openingBalance: true } },
  branch:   { select: { id: true, name: true } },
    salesman: { select: { id: true, name: true } }, // ← add

  items: {
    select: {
      id:            true,
      productId:     true,
      quantity:      true,
      unitPrice:     true,
      discount:      true,
      subtotal:      true,
      total:         true,
      purchasePrice: true,
      product: {
        select: {
          id:          true,
          productName: true,
          sku:         true,
          stock:       true,
          brandId:     true,
          subBrandId:  true,
        },
      },
    },
  },
  salesReturns: {
    select: {
      id:         true,
      returnNo:   true,
      grandTotal: true,
      returnDate: true,
    },
  },
  payments: {
    select: {
      id:            true,
      amount:        true,
      paidOn:        true,
      paymentMethod: true,
      paymentNote:   true,
      dueDate:       true,
    },
  },
} satisfies Prisma.SaleSelect;

// ── Types ──────────────────────────────────────────────────────────────────────

export interface SaleItemInput {
  productId:      string;
  quantity:       number;
  unitPrice:      number;
  discount?:      number;
  subtotal?:      number;
  total?:         number;
  purchasePrice?: number;
}

export interface SalePaymentInput {
  amount:         number;
  paidOn:         Date | string;
  paymentMethod:  string;
  paymentNote?:   string | null;
  dueDate?:       Date | string | null;
}

export interface CreateSaleData {
  customerId:   string;
  branchId:     string;
    salesmanId?:  string | null;                    // ← add

  salesdate:    Date | string;
  status?:      string;
  invoiceNo?:   string;
  grandTotal?:  number;
  dueAmount?:   number;
  paidAmount?:  number;
  items:        SaleItemInput[];
  salesPayment: SalePaymentInput[];
}

export interface UpdateSaleData extends CreateSaleData {}

export interface ListSalesParams {
  page?:     number;
  limit?:    number;
  from?:     string;
  to?:       string;
  branchId?: string;
  salesmanId?: string;
}

// ── Create ─────────────────────────────────────────────────────────────────────

export async function createSaleService(data: CreateSaleData) {
  const { items, salesPayment, status, ...saleData } = data;

  // Validate FK references BEFORE the transaction — gives a clear 400 error
await validateRefs(saleData.customerId, saleData.branchId, items, saleData.salesmanId);

  const grandTotal = items.reduce((s, i) => s + (i.total ?? i.quantity * i.unitPrice), 0);
  const paidAmount = salesPayment.reduce((s, p) => s + (p.amount ?? 0), 0);
  const dueAmount  = grandTotal - paidAmount;
  const invoiceNo  = await generateInvoiceNo();

  return prisma.$transaction(async (tx) => {
    const sale = await tx.sale.create({
      data: {
        invoiceNo,
        salesDate:     new Date(saleData.salesdate),
        customerId:    saleData.customerId,
        branchId:      saleData.branchId,
            salesmanId:    saleData.salesmanId ?? null,   // ← add

        grandTotal:    new Prisma.Decimal(grandTotal),
        paymentStatus: toPaymentStatus(dueAmount, paidAmount),
        paymentDue:    new Prisma.Decimal(Math.max(0, dueAmount)),
        items: {
          create: items.map((item) => ({
            productId:     item.productId,
            quantity:      item.quantity,
            unitPrice:     new Prisma.Decimal(item.unitPrice),
            discount:      new Prisma.Decimal(item.discount      ?? 0),
            subtotal:      new Prisma.Decimal(item.subtotal      ?? item.quantity * item.unitPrice),
            total:         new Prisma.Decimal(item.total         ?? item.quantity * item.unitPrice),
            purchasePrice: new Prisma.Decimal(item.purchasePrice ?? 0),
          })),
        },
        payments: {
          create: salesPayment
            .filter((p) => (p.amount ?? 0) > 0)
            .map((p) => ({
              amount:        new Prisma.Decimal(p.amount),
              paidOn:        new Date(p.paidOn),
              paymentMethod: toPaymentMethod(p.paymentMethod),
              paymentNote:   p.paymentNote  ?? null,
              dueDate:       p.dueDate ? new Date(p.dueDate) : null,
            })),
        },
      },
      select: SALE_SELECT,
    });

    if (status === 'Dispatched') {
      for (const item of items) {
        await tx.product.update({
          where: { id: item.productId },
          data:  { stock: { decrement: item.quantity } },
        });
      }
    }

    if (dueAmount > 0) {
      await tx.customer.update({
        where: { id: saleData.customerId },
        data:  { openingBalance: { increment: new Prisma.Decimal(dueAmount) } },
      });
    }

    return sale;
  });
}

// ── List ───────────────────────────────────────────────────────────────────────

export async function listSalesService(params: ListSalesParams) {
  const page  = params.page  ?? 1;
  const limit = params.limit ?? 10;
  const skip  = (page - 1) * limit;

  const where: Prisma.SaleWhereInput = {};
  if (params.branchId) where.branchId = params.branchId;
  if (params.salesmanId) where.salesmanId = params.salesmanId;
  if (params.from || params.to) {
    where.salesDate = {
      ...(params.from ? { gte: new Date(params.from.includes('T') ? params.from : `${params.from}T00:00:00.000`) } : {}),
      ...(params.to   ? { lte: new Date(params.to.includes('T') ? params.to : `${params.to}T23:59:59.999`)   } : {}),
    };
  }

  const [sales, totalCount, aggregates] = await Promise.all([
    prisma.sale.findMany({
      where, skip, take: limit, orderBy: { salesDate: 'desc' }, select: SALE_SELECT,
    }),
    prisma.sale.count({ where }),
    prisma.sale.aggregate({ where, _sum: { grandTotal: true, paymentDue: true } }),
  ]);

  const grandTotalSum = Number(aggregates._sum.grandTotal ?? 0);
  const dueAmountSum  = Number(aggregates._sum.paymentDue  ?? 0);

  return {
    sales,
    metadata: {
      totalCount,
      totalPages:  Math.ceil(totalCount / limit),
      currentPage: page,
      hasNextPage: page < Math.ceil(totalCount / limit),
      hasPrevPage: page > 1,
    },
    totals: {
      grandTotal: grandTotalSum,
      dueAmount:  dueAmountSum,
      paidAmount: grandTotalSum - dueAmountSum,
    },
  };
}

// ── Get single ─────────────────────────────────────────────────────────────────

export async function getSaleService(id: string) {
  const sale = await prisma.sale.findUnique({ where: { id }, select: SALE_SELECT });
  if (!sale) throw new Error('Sale not found');
  return sale;
}

// ── Update ─────────────────────────────────────────────────────────────────────

export async function updateSaleService(id: string, data: UpdateSaleData) {
  const { items, salesPayment, status, ...saleData } = data;

  const existing = await prisma.sale.findUnique({
    where:  { id },
    select: { paymentDue: true, customerId: true, items: { select: { productId: true, quantity: true } } },
  });
  if (!existing) throw new Error('Sale not found');

await validateRefs(saleData.customerId, saleData.branchId, items, saleData.salesmanId);

  const grandTotal = items.reduce((s, i) => s + (i.total ?? i.quantity * i.unitPrice), 0);
  const paidAmount = salesPayment.reduce((s, p) => s + (p.amount ?? 0), 0);
  const dueAmount  = grandTotal - paidAmount;
  const oldDue     = Number(existing.paymentDue);

  return prisma.$transaction(async (tx) => {
    for (const old of existing.items) {
      await tx.product.update({
        where: { id: old.productId },
        data:  { stock: { increment: old.quantity } },
      });
    }

    await tx.saleItem.deleteMany    ({ where: { saleId: id } });
    await tx.salesPayment.deleteMany({ where: { saleId: id } });

    const sale = await tx.sale.update({
      where: { id },
      data: {
        salesDate:     saleData.salesdate ? new Date(saleData.salesdate) : undefined,
        customerId:    saleData.customerId,
        branchId:      saleData.branchId,
            salesmanId:    saleData.salesmanId ?? null,   // ← add

        grandTotal:    new Prisma.Decimal(grandTotal),
        paymentStatus: toPaymentStatus(dueAmount, paidAmount),
        paymentDue:    new Prisma.Decimal(Math.max(0, dueAmount)),
        items: {
          create: items.map((item) => ({
            productId:     item.productId,
            quantity:      item.quantity,
            unitPrice:     new Prisma.Decimal(item.unitPrice),
            discount:      new Prisma.Decimal(item.discount      ?? 0),
            subtotal:      new Prisma.Decimal(item.subtotal      ?? item.quantity * item.unitPrice),
            total:         new Prisma.Decimal(item.total         ?? item.quantity * item.unitPrice),
            purchasePrice: new Prisma.Decimal(item.purchasePrice ?? 0),
          })),
        },
        payments: {
          create: salesPayment
            .filter((p) => (p.amount ?? 0) > 0)
            .map((p) => ({
              amount:        new Prisma.Decimal(p.amount),
              paidOn:        new Date(p.paidOn),
              paymentMethod: toPaymentMethod(p.paymentMethod),
              paymentNote:   p.paymentNote  ?? null,
              dueDate:       p.dueDate ? new Date(p.dueDate) : null,
            })),
        },
      },
      select: SALE_SELECT,
    });

    if (status === 'Dispatched') {
      for (const item of items) {
        await tx.product.update({
          where: { id: item.productId },
          data:  { stock: { decrement: item.quantity } },
        });
      }
    }

    const delta = dueAmount - oldDue;
    if (delta !== 0) {
      await tx.customer.update({
        where: { id: saleData.customerId ?? existing.customerId },
        data:  { openingBalance: { increment: new Prisma.Decimal(delta) } },
      });
    }

    return sale;
  });
}

// ── Update status ──────────────────────────────────────────────────────────────

// sales.service.ts — updateSaleStatusService
export async function updateSaleStatusService(id: string, status: string) {
  // Map frontend order-flow status → Prisma PaymentStatus
  const statusMap: Record<string, PaymentStatus> = {
    Dispatched: PaymentStatus.PAID,
    Ordered:    PaymentStatus.PENDING,
    Cancelled:  PaymentStatus.PENDING, // or handle separately
  };

  const prismaStatus = statusMap[status];
  if (!prismaStatus) throw new Error(`Invalid status: ${status}`);

  const sale = await prisma.sale.findUnique({
    where:  { id },
    select: { paymentStatus: true, items: { select: { productId: true, quantity: true } } },
  });
  if (!sale) throw new Error('Sale not found');

  const prevStatus = sale.paymentStatus;

  return prisma.$transaction(async (tx) => {
    const updated = await tx.sale.update({
      where: { id },
      data:  { paymentStatus: prismaStatus }, // ✅ Now a valid enum
      select: SALE_SELECT,
    });

    // Decrement stock only when going TO Dispatched
    if (status === 'Dispatched' && prevStatus !== PaymentStatus.PAID) {
      for (const item of sale.items) {
        await tx.product.update({
          where: { id: item.productId },
          data:  { stock: { decrement: item.quantity } },
        });
      }
    }

    return updated;
  });
}
// ── Delete ─────────────────────────────────────────────────────────────────────

export async function deleteSaleService(id: string) {
  const sale = await prisma.sale.findUnique({
    where:  { id },
    select: { paymentDue: true, customerId: true },
  });
  if (!sale) throw new Error('Sale not found');

  return prisma.$transaction(async (tx) => {
    if (Number(sale.paymentDue) > 0) {
      await tx.customer.update({
        where: { id: sale.customerId },
        data:  { openingBalance: { decrement: sale.paymentDue } },
      });
    }
    return tx.sale.delete({ where: { id }, select: SALE_SELECT });
  });
}