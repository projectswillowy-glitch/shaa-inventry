import { PrismaClient, TransactionType, PaymentMethod } from '@prisma/client';

const prisma = new PrismaClient();

export interface CreateBalancePaymentData {
  supplierId?:   string;
  customerId?:   string;
  amount:        number;
  paidOn:        string | Date;
  paymentMethod: PaymentMethod;
  paymentNote?:  string | null;
}

export async function createBalancePaymentService(data: CreateBalancePaymentData) {
  const { supplierId, customerId, amount, paidOn, paymentMethod, paymentNote } = data;

  const transactionType: TransactionType = supplierId ? 'SUPPLIER' : 'CUSTOMER';

  const payment = await prisma.balancePayment.create({
    data: {
      transactionType,
      supplierId:   supplierId ?? null,
      customerId:   customerId ?? null,
      amount,
      paidOn:       new Date(paidOn),
      paymentMethod,
      paymentNote:  paymentNote ?? null,
    },
  });

  // Update supplier purchaseDue by distributing across oldest purchases first
  // balance-payment.service.ts — in createBalancePaymentService

if (supplierId) {
  const purchases = await prisma.purchase.findMany({
    where:   { supplierId, paymentDue: { gt: 0 } },
    orderBy: { createdAt: 'asc' },
  });

  let remaining = amount;

  // 1. Distribute across purchases first
  for (const purchase of purchases) {
    if (remaining <= 0) break;
    const due       = Number(purchase.paymentDue);
    const deduction = Math.min(due, remaining);
    const newDue    = due - deduction;
    await prisma.purchase.update({
      where: { id: purchase.id },
      data:  {
        paymentDue:    newDue,
        paymentStatus: newDue === 0 ? 'PAID' : 'PARTIAL',
      },
    });
    remaining -= deduction;
  }

  // 2. If there's still remaining amount, reduce openingBalance
  if (remaining > 0) {
    const supplier = await prisma.supplier.findUnique({ where: { id: supplierId } });
    if (supplier) {
      const newOpening = Math.max(0, Number(supplier.openingBalance) - remaining);
      await prisma.supplier.update({
        where: { id: supplierId },
        data:  { openingBalance: newOpening },
      });
    }
  }
}
  if (customerId) {
    const sales = await prisma.sale.findMany({
      where:   { customerId, paymentDue: { gt: 0 } },
      orderBy: { createdAt: 'asc' },
    });

    let remaining = amount;
    for (const sale of sales) {
      if (remaining <= 0) break;
      const due       = Number(sale.paymentDue);
      const deduction = Math.min(due, remaining);
      const newDue    = due - deduction;
      await prisma.sale.update({
        where: { id: sale.id },
        data:  {
          paymentDue:    newDue,
          paymentStatus: newDue === 0 ? 'PAID' : 'PARTIAL',
        },
      });
      remaining -= deduction;
    }
  }

  return payment;
}

export async function listBalancePaymentsService(filters: {
  supplierId?: string;
  customerId?: string;
}) {
  const payments = await prisma.balancePayment.findMany({
    where: {
      ...(filters.supplierId && { supplierId: filters.supplierId }),
      ...(filters.customerId && { customerId: filters.customerId }),
    },
    orderBy: { paidOn: 'desc' },
  });

  return payments.map((p) => ({
    ...p,
    amount: Number(p.amount),
    // Alias fields the frontend expects
    method: p.paymentMethod,
    note:   p.paymentNote,
  }));
}

export async function deleteBalancePaymentService(id: string) {
  const payment = await prisma.balancePayment.findUnique({ where: { id } });
  if (!payment) throw new Error('Payment not found');

  const amount = Number(payment.amount);

  if (payment.supplierId) {
    const purchases = await prisma.purchase.findMany({
      where:   { supplierId: payment.supplierId },
      orderBy: { createdAt: 'desc' },
    });

    let toRestore = amount;
    for (const purchase of purchases) {
      if (toRestore <= 0) break;
      const currentDue = Number(purchase.paymentDue);
      const total      = Number(purchase.totalAmount);
      const canRestore = total - currentDue;
      if (canRestore <= 0) continue;
      const restore = Math.min(canRestore, toRestore);
      const newDue  = currentDue + restore;
      await prisma.purchase.update({
        where: { id: purchase.id },
        data:  {
          paymentDue:    newDue,
          paymentStatus: newDue >= total ? 'PENDING' : 'PARTIAL',
        },
      });
      toRestore -= restore;
    }

    if (toRestore > 0) {
      const supplier = await prisma.supplier.findUnique({ where: { id: payment.supplierId } });
      if (supplier) {
        await prisma.supplier.update({
          where: { id: payment.supplierId },
          data:  { openingBalance: Number(supplier.openingBalance) + toRestore },
        });
      }
    }
  }

  if (payment.customerId) {
    const sales = await prisma.sale.findMany({
      where:   { customerId: payment.customerId },
      orderBy: { createdAt: 'desc' },
    });

    let toRestore = amount;
    for (const sale of sales) {
      if (toRestore <= 0) break;
      const currentDue = Number(sale.paymentDue);
      const total      = Number(sale.grandTotal);
      const canRestore = total - currentDue;
      if (canRestore <= 0) continue;
      const restore = Math.min(canRestore, toRestore);
      const newDue  = currentDue + restore;
      await prisma.sale.update({
        where: { id: sale.id },
        data:  {
          paymentDue:    newDue,
          paymentStatus: newDue >= total ? 'PENDING' : 'PARTIAL',
        },
      });
      toRestore -= restore;
    }

    if (toRestore > 0) {
      const customer = await prisma.customer.findUnique({ where: { id: payment.customerId } });
      if (customer) {
        await prisma.customer.update({
          where: { id: payment.customerId },
          data:  { openingBalance: Number(customer.openingBalance) + toRestore },
        });
      }
    }
  }

  await prisma.balancePayment.delete({ where: { id } });
  return { success: true };
}