// src/services/sales-return.service.ts
import { PrismaClient, Prisma, RefundMethod, PaymentMethod, PaymentStatus } from '@prisma/client';

const prisma = new PrismaClient();

function toRefundMethod(raw: string): RefundMethod {
  const map: Record<string, RefundMethod> = {
    original: RefundMethod.ORIGINAL,
    cash:     RefundMethod.CASH,
    credit:   RefundMethod.CREDIT,
  };
  const method = map[String(raw).toLowerCase()];
  if (!method) throw new Error(`Invalid refund method: ${raw}`);
  return method;
}

function toPaymentMethod(raw: string): PaymentMethod {
  const map: Record<string, PaymentMethod> = {
    cash: PaymentMethod.CASH,
    card: PaymentMethod.CARD,
    upi: PaymentMethod.UPI,
    cheque: PaymentMethod.CHEQUE,
    bank: PaymentMethod.BANK_TRANSFER,
    bank_transfer: PaymentMethod.BANK_TRANSFER,
    other: PaymentMethod.OTHER,
  };
  return map[String(raw).toLowerCase()] ?? PaymentMethod.OTHER;
}

function toPaymentStatus(due: number, paid: number): PaymentStatus {
  if (due <= 0) return PaymentStatus.PAID;
  if (paid > 0) return PaymentStatus.PARTIAL;
  return PaymentStatus.PENDING;
}

function generateReturnNo(count: number) {
  const year = new Date().getFullYear();
  return `RET-${year}-${String(count + 1).padStart(3, '0')}`;
}

const RETURN_SELECT = {
  id:           true,
  returnNo:     true,
  returnDate:   true,
  saleId:       true,
  customerId:   true,
  branchId:     true,
  refundMethod: true,
  reason:       true,
  grandTotal:   true,
  createdAt:    true,
  sale:     { select: { id: true, invoiceNo: true, grandTotal: true, paymentDue: true } },
  customer: { select: { id: true, name: true, phone: true } },
  branch:   { select: { id: true, name: true } },
  items: {
    select: {
      id:        true,
      productId: true,
      quantity:  true,
      unitPrice: true,
      subtotal:  true,
      total:     true,
      product: { select: { id: true, productName: true, sku: true } },
    },
  },
} satisfies Prisma.SalesReturnSelect;

export interface RefundItemInput {
  productId: string;
  quantity:  number;
}

export interface ExchangeItemInput {
  productId: string;
  quantity: number;
  unitPrice?: number;
  total?: number;
  purchasePrice?: number;
}

export interface ExtraPaymentInput {
  amount: number;
  paymentMethod: string;
  paymentNote?: string | null;
}

export interface CreateRefundData {
  saleId:       string;
  refundMethod: string;
  reason?:      string | null;
  items:        RefundItemInput[];
  exchangeItems?: ExchangeItemInput[];
  extraPayment?: ExtraPaymentInput | null;
}

export interface UpdateRefundData {
  refundMethod?: string;
  reason?:       string | null;
  items?:        RefundItemInput[];
  exchangeItems?: ExchangeItemInput[];
  extraPayment?: ExtraPaymentInput | null;
}

type SaleItemSnapshot = {
  productId: string;
  quantity: number;
  unitPrice: Prisma.Decimal;
  discount: Prisma.Decimal;
  subtotal: Prisma.Decimal;
  total: Prisma.Decimal;
  purchasePrice: Prisma.Decimal;
};

async function resolveRefundLines(
  saleId: string,
  items: RefundItemInput[],
  excludeReturnId?: string,
) {
  const sale = await prisma.sale.findUnique({
    where: { id: saleId },
    select: {
      id: true,
      invoiceNo: true,
      salesDate: true,
      customerId: true,
      branchId: true,
      salesmanId: true,
      grandTotal: true,
      paymentDue: true,
      paymentStatus: true,
      items: {
        select: {
          productId: true,
          quantity: true,
          unitPrice: true,
          discount: true,
          subtotal: true,
          total: true,
          purchasePrice: true,
        },
      },
      payments: { select: { amount: true } },
      salesReturns: {
        where: excludeReturnId ? { id: { not: excludeReturnId } } : undefined,
        select: { items: { select: { productId: true, quantity: true } } },
      },
    },
  });

  if (!sale) throw new Error('Sale not found');

  const returnedQtyMap = new Map<string, number>();
  for (const ret of sale.salesReturns) {
    for (const ri of ret.items) {
      returnedQtyMap.set(ri.productId, (returnedQtyMap.get(ri.productId) ?? 0) + ri.quantity);
    }
  }

  const refundLines = items.map((item) => {
    if (!item.productId) throw new Error('productId is required for each refund item');
    if (!Number.isFinite(item.quantity) || item.quantity <= 0) {
      throw new Error('Refund quantity must be greater than zero');
    }

    const saleItem = sale.items.find((si) => si.productId === item.productId);
    if (!saleItem) throw new Error(`Product ${item.productId} was not part of this sale`);

    const alreadyReturned = returnedQtyMap.get(item.productId) ?? 0;
    const remaining = saleItem.quantity - alreadyReturned;

    if (item.quantity > remaining) {
      throw new Error(`Cannot refund ${item.quantity} unit(s) — only ${remaining} unit(s) of this item remain eligible for return`);
    }

    const unitPrice = Number(saleItem.unitPrice);
    const originalLineTotal = Number(saleItem.total);
    const unitEffectiveTotal = saleItem.quantity > 0 ? originalLineTotal / saleItem.quantity : unitPrice;
    const lineTotal = unitEffectiveTotal * item.quantity;

    return {
      productId: item.productId,
      quantity: item.quantity,
      unitPrice,
      lineTotal,
    };
  });

  return { sale, refundLines };
}

async function resolveExchangeLines(exchangeItems: ExchangeItemInput[] = []) {
  if (!exchangeItems.length) return [];

  const productIds = [...new Set(exchangeItems.map((i) => i.productId))];
  const products = await prisma.product.findMany({
    where: { id: { in: productIds } },
    select: { id: true, sellingPrice: true, purchasePrice: true, stock: true },
  });
  const productMap = new Map(products.map((p) => [p.id, p]));

  return exchangeItems.map((item) => {
    if (!item.productId) throw new Error('productId is required for each exchange item');
    if (!Number.isFinite(item.quantity) || item.quantity <= 0) {
      throw new Error('Exchange quantity must be greater than zero');
    }

    const product = productMap.get(item.productId);
    if (!product) throw new Error(`Exchange product not found: ${item.productId}`);
    if (product.stock < item.quantity) {
      throw new Error(`Insufficient stock for exchange product ${item.productId}. Available: ${product.stock}`);
    }

    const unitPrice = Number(item.unitPrice ?? product.sellingPrice ?? 0);
    const purchasePrice = Number(item.purchasePrice ?? product.purchasePrice ?? 0);
    const total = Number(item.total ?? unitPrice * item.quantity);

    return {
      productId: item.productId,
      quantity: item.quantity,
      unitPrice,
      purchasePrice,
      subtotal: total,
      total,
    };
  });
}

function rebuildSaleItemsAfterExchange(
  existingItems: SaleItemSnapshot[],
  refundLines: { productId: string; quantity: number }[],
  exchangeLines: Awaited<ReturnType<typeof resolveExchangeLines>>,
) {
  const refundQtyMap = new Map<string, number>();
  for (const line of refundLines) {
    refundQtyMap.set(line.productId, (refundQtyMap.get(line.productId) ?? 0) + line.quantity);
  }

  const rebuilt: Array<{
    productId: string;
    quantity: number;
    unitPrice: number;
    discount: number;
    subtotal: number;
    total: number;
    purchasePrice: number;
  }> = [];

  for (const item of existingItems) {
    const returnQty = refundQtyMap.get(item.productId) ?? 0;
    const remainingQty = item.quantity - returnQty;
    if (remainingQty <= 0) continue;

    const unitPrice = Number(item.unitPrice);
    const perUnitDiscount = item.quantity > 0 ? Number(item.discount) / item.quantity : 0;
    const perUnitTotal = item.quantity > 0 ? Number(item.total) / item.quantity : unitPrice;
    const lineDiscount = perUnitDiscount * remainingQty;
    const lineTotal = perUnitTotal * remainingQty;

    rebuilt.push({
      productId: item.productId,
      quantity: remainingQty,
      unitPrice,
      discount: lineDiscount,
      subtotal: unitPrice * remainingQty,
      total: lineTotal,
      purchasePrice: Number(item.purchasePrice),
    });
  }

  for (const item of exchangeLines) {
    const existing = rebuilt.find((r) => r.productId === item.productId && r.unitPrice === item.unitPrice);
    if (existing) {
      existing.quantity += item.quantity;
      existing.subtotal += item.subtotal;
      existing.total += item.total;
    } else {
      rebuilt.push({
        productId: item.productId,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        discount: 0,
        subtotal: item.subtotal,
        total: item.total,
        purchasePrice: item.purchasePrice,
      });
    }
  }

  if (!rebuilt.length) throw new Error('Sale invoice cannot be empty after return');
  return rebuilt;
}

async function applyExchangeToSale(
  tx: Prisma.TransactionClient,
  data: {
    sale: Awaited<ReturnType<typeof resolveRefundLines>>['sale'];
    refundLines: { productId: string; quantity: number; lineTotal: number }[];
    exchangeLines: Awaited<ReturnType<typeof resolveExchangeLines>>;
    extraPayment?: ExtraPaymentInput | null;
  },
) {
  const { sale, refundLines, exchangeLines, extraPayment } = data;
  if (!exchangeLines.length) return;

  const rebuiltItems = rebuildSaleItemsAfterExchange(sale.items, refundLines, exchangeLines);
  const newGrandTotal = rebuiltItems.reduce((sum, i) => sum + i.total, 0);
  const existingPaid = sale.payments.reduce((sum, p) => sum + Number(p.amount), 0);
  const extraPaid = Number(extraPayment?.amount ?? 0);
  const newPaidAmount = existingPaid + extraPaid;
  const newDue = Math.max(0, newGrandTotal - newPaidAmount);

  await tx.saleItem.deleteMany({ where: { saleId: sale.id } });
  await tx.sale.update({
    where: { id: sale.id },
    data: {
      grandTotal: new Prisma.Decimal(newGrandTotal),
      paymentDue: new Prisma.Decimal(newDue),
      paymentStatus: toPaymentStatus(newDue, newPaidAmount),
      items: {
        create: rebuiltItems.map((item) => ({
          productId: item.productId,
          quantity: item.quantity,
          unitPrice: new Prisma.Decimal(item.unitPrice),
          discount: new Prisma.Decimal(item.discount),
          subtotal: new Prisma.Decimal(item.subtotal),
          total: new Prisma.Decimal(item.total),
          purchasePrice: new Prisma.Decimal(item.purchasePrice),
        })),
      },
      payments: extraPaid > 0
        ? {
            create: [{
              amount: new Prisma.Decimal(extraPaid),
              paidOn: new Date(),
              paymentMethod: toPaymentMethod(extraPayment?.paymentMethod ?? 'cash'),
              paymentNote: extraPayment?.paymentNote ?? 'Exchange balance payment',
              dueDate: null,
            }],
          }
        : undefined,
    },
  });

  for (const item of exchangeLines) {
    await tx.product.update({
      where: { id: item.productId },
      data: { stock: { decrement: item.quantity } },
    });
  }
}

export async function createSalesReturnService(data: CreateRefundData) {
  if (!data.items.length) throw new Error('At least one item is required for refund');

  const refundMethod = toRefundMethod(data.refundMethod);
  const { sale, refundLines } = await resolveRefundLines(data.saleId, data.items);
  const exchangeLines = await resolveExchangeLines(data.exchangeItems ?? []);
  const grandTotal = refundLines.reduce((s, l) => s + l.lineTotal, 0);
  const exchangeTotal = exchangeLines.reduce((s, l) => s + l.total, 0);
  const balanceAmount = Math.max(0, exchangeTotal - grandTotal);
  const count = await prisma.salesReturn.count();

  if (balanceAmount > 0 && Number(data.extraPayment?.amount ?? 0) < balanceAmount) {
    throw new Error(`Exchange balance payment required: ${balanceAmount.toFixed(2)}`);
  }

  return prisma.$transaction(async (tx) => {
    const salesReturn = await tx.salesReturn.create({
      data: {
        returnNo: generateReturnNo(count),
        returnDate: new Date(),
        saleId: sale.id,
        customerId: sale.customerId,
        branchId: sale.branchId,
        refundMethod,
        reason: data.reason?.trim() || null,
        grandTotal: new Prisma.Decimal(grandTotal),
        items: {
          create: refundLines.map((l) => ({
            productId: l.productId,
            quantity: l.quantity,
            unitPrice: new Prisma.Decimal(l.unitPrice),
            subtotal: new Prisma.Decimal(l.lineTotal),
            total: new Prisma.Decimal(l.lineTotal),
          })),
        },
      },
      select: RETURN_SELECT,
    });

    for (const l of refundLines) {
      await tx.product.update({ where: { id: l.productId }, data: { stock: { increment: l.quantity } } });
    }

    if (exchangeLines.length) {
      await applyExchangeToSale(tx, { sale, refundLines, exchangeLines, extraPayment: data.extraPayment });
    }

    if (!exchangeLines.length && refundMethod === RefundMethod.CREDIT) {
      await tx.customer.update({
        where: { id: sale.customerId },
        data: { openingBalance: { decrement: new Prisma.Decimal(grandTotal) } },
      });
    }

    return { ...salesReturn, exchangeTotal, balanceAmount };
  });
}

export async function updateSalesReturnService(id: string, data: UpdateRefundData) {
  const existing = await prisma.salesReturn.findUnique({
    where: { id },
    select: {
      id: true,
      saleId: true,
      customerId: true,
      refundMethod: true,
      grandTotal: true,
      items: { select: { productId: true, quantity: true } },
    },
  });
  if (!existing) throw new Error('Refund not found');

  const newRefundMethod = data.refundMethod ? toRefundMethod(data.refundMethod) : existing.refundMethod;

  let refundLines: Awaited<ReturnType<typeof resolveRefundLines>>['refundLines'] | null = null;
  if (data.items) {
    if (!data.items.length) throw new Error('At least one item is required');
    ({ refundLines } = await resolveRefundLines(existing.saleId, data.items, id));
  }

  const newGrandTotal = refundLines ? refundLines.reduce((s, l) => s + l.lineTotal, 0) : Number(existing.grandTotal);
  const oldGrandTotal = Number(existing.grandTotal);
  const oldRefundMethod = existing.refundMethod;

  return prisma.$transaction(async (tx) => {
    if (refundLines) {
      for (const old of existing.items) {
        await tx.product.update({ where: { id: old.productId }, data: { stock: { decrement: old.quantity } } });
      }
    }

    if (oldRefundMethod === RefundMethod.CREDIT) {
      await tx.customer.update({
        where: { id: existing.customerId },
        data: { openingBalance: { increment: new Prisma.Decimal(oldGrandTotal) } },
      });
    }

    const itemsUpdate = refundLines
      ? {
          deleteMany: {},
          create: refundLines.map((l) => ({
            productId: l.productId,
            quantity: l.quantity,
            unitPrice: new Prisma.Decimal(l.unitPrice),
            subtotal: new Prisma.Decimal(l.lineTotal),
            total: new Prisma.Decimal(l.lineTotal),
          })),
        }
      : undefined;

    const updated = await tx.salesReturn.update({
      where: { id },
      data: {
        refundMethod: newRefundMethod,
        reason: data.reason !== undefined ? (data.reason?.trim() || null) : undefined,
        grandTotal: new Prisma.Decimal(newGrandTotal),
        items: itemsUpdate,
      },
      select: RETURN_SELECT,
    });

    if (refundLines) {
      for (const l of refundLines) {
        await tx.product.update({ where: { id: l.productId }, data: { stock: { increment: l.quantity } } });
      }
    }

    if (newRefundMethod === RefundMethod.CREDIT) {
      await tx.customer.update({
        where: { id: existing.customerId },
        data: { openingBalance: { decrement: new Prisma.Decimal(newGrandTotal) } },
      });
    }

    return updated;
  });
}

export async function deleteSalesReturnService(id: string) {
  const existing = await prisma.salesReturn.findUnique({
    where: { id },
    select: {
      id: true,
      customerId: true,
      refundMethod: true,
      grandTotal: true,
      items: { select: { productId: true, quantity: true } },
    },
  });
  if (!existing) throw new Error('Refund not found');

  return prisma.$transaction(async (tx) => {
    for (const item of existing.items) {
      await tx.product.update({ where: { id: item.productId }, data: { stock: { decrement: item.quantity } } });
    }

    if (existing.refundMethod === RefundMethod.CREDIT) {
      await tx.customer.update({
        where: { id: existing.customerId },
        data: { openingBalance: { increment: existing.grandTotal } },
      });
    }

    return tx.salesReturn.delete({ where: { id }, select: RETURN_SELECT });
  });
}

export interface ListSalesReturnsParams {
  page?: number;
  limit?: number;
  saleId?: string;
  branchId?: string;
}

export async function listSalesReturnsService(params: ListSalesReturnsParams) {
  const page = params.page ?? 1;
  const limit = params.limit ?? 10;
  const skip = (page - 1) * limit;

  const where: Prisma.SalesReturnWhereInput = {};
  if (params.saleId) where.saleId = params.saleId;
  if (params.branchId) where.branchId = params.branchId;

  const [returns, totalCount, aggregates] = await Promise.all([
    prisma.salesReturn.findMany({
      where,
      skip,
      take: limit,
      orderBy: { returnDate: 'desc' },
      select: RETURN_SELECT,
    }),
    prisma.salesReturn.count({ where }),
    prisma.salesReturn.aggregate({ where, _sum: { grandTotal: true } }),
  ]);

  return {
    returns,
    metadata: {
      totalCount,
      totalPages: Math.ceil(totalCount / limit),
      currentPage: page,
      hasNextPage: page < Math.ceil(totalCount / limit),
      hasPrevPage: page > 1,
    },
    totals: { grandTotal: Number(aggregates._sum.grandTotal ?? 0) },
  };
}

export async function getSalesReturnService(id: string) {
  const salesReturn = await prisma.salesReturn.findUnique({ where: { id }, select: RETURN_SELECT });
  if (!salesReturn) throw new Error('Refund not found');
  return salesReturn;
}
