// src/services/reports.service.ts
import { PrismaClient, Prisma } from '@prisma/client';
const prisma = new PrismaClient();

export interface ReportParams {
  from?:     string;
  to?:       string;
  branchId?: string;
}

// ── Trial Balance ──────────────────────────────────────────────────────────────
// Pulls real aggregates from your existing tables

export async function getTrialBalanceService(params: ReportParams) {
  const where = buildDateWhere(params);

  const [
    salesTotal,
    purchasesTotal,
    expensesTotal,
    salesPaymentsReceived,
    purchasePaymentsMade,
    salesDue,
    purchasesDue,
    inventory,
  ] = await Promise.all([
    prisma.sale.aggregate({
      where: { ...(params.branchId && { branchId: params.branchId }), ...where.sale },
      _sum: { grandTotal: true },
    }),
    prisma.purchase.aggregate({
      where: { ...(params.branchId && { branchId: params.branchId }), ...where.purchase },
      _sum: { totalAmount: true },
    }),
    prisma.expense.aggregate({
      where: { ...(params.branchId && { branchId: params.branchId }), ...where.expense },
      _sum: { amount: true },
    }),
    prisma.salesPayment.aggregate({
      where: where.salesPayment,
      _sum: { amount: true },
    }),
    prisma.purchasePayment.aggregate({
      where: where.purchasePayment,
      _sum: { amount: true },
    }),
    prisma.sale.aggregate({
      where: { ...(params.branchId && { branchId: params.branchId }) },
      _sum: { paymentDue: true },
    }),
    prisma.purchase.aggregate({
      where: { ...(params.branchId && { branchId: params.branchId }) },
      _sum: { paymentDue: true },
    }),
    prisma.product.aggregate({
      where: { ...(params.branchId && { branchId: params.branchId }) },
      _sum: { stock: true },
      // Note: stock count only; multiply by avg cost for valuation
    }),
  ]);

  const salesRevenue   = Number(salesTotal._sum.grandTotal    ?? 0);
  const cogsPurchases  = Number(purchasesTotal._sum.totalAmount ?? 0);
  const totalExpenses  = Number(expensesTotal._sum.amount      ?? 0);
  const cashReceived   = Number(salesPaymentsReceived._sum.amount  ?? 0);
  const cashPaid       = Number(purchasePaymentsMade._sum.amount   ?? 0);
  const accountsRec    = Number(salesDue._sum.paymentDue      ?? 0);
  const accountsPay    = Number(purchasesDue._sum.paymentDue  ?? 0);

  // Build the chart of accounts from real data
  const accounts = [
    { code: "1010", name: "Cash & Bank",                category: "Assets",      debit: cashReceived,  credit: cashPaid },
    { code: "1020", name: "Accounts Receivable",        category: "Assets",      debit: accountsRec,   credit: 0 },
    { code: "2010", name: "Accounts Payable",           category: "Liabilities", debit: 0,             credit: accountsPay },
    { code: "4010", name: "Sales Revenue",              category: "Revenue",     debit: 0,             credit: salesRevenue },
    { code: "5010", name: "Cost of Goods Sold",         category: "Expenses",    debit: cogsPurchases, credit: 0 },
    { code: "5020", name: "Operating Expenses",         category: "Expenses",    debit: totalExpenses, credit: 0 },
  ];

  const totals = accounts.reduce(
    (sum, a) => ({ debit: sum.debit + a.debit, credit: sum.credit + a.credit }),
    { debit: 0, credit: 0 }
  );

  return { accounts, totals, isBalanced: Math.abs(totals.debit - totals.credit) < 0.01 };
}

// ── Ledger ─────────────────────────────────────────────────────────────────────

export async function getLedgerService(params: ReportParams & { accountCode: string }) {
  const dateFilter = buildDateFilter(params);

  // Map account codes to real data sources
  const accountMap: Record<string, () => Promise<any[]>> = {
    "1010": async () => {
      const [inflow, outflow] = await Promise.all([
        prisma.salesPayment.findMany({
          where: { paidOn: dateFilter },
          select: { id: true, amount: true, paidOn: true, paymentNote: true, sale: { select: { invoiceNo: true } } },
          orderBy: { paidOn: 'asc' },
        }),
        prisma.purchasePayment.findMany({
          where: { paidOn: dateFilter },
          select: { id: true, amount: true, paidOn: true, paymentNote: true, purchase: { select: { purchaseNo: true } } },
          orderBy: { paidOn: 'asc' },
        }),
      ]);
      return [
        ...inflow.map(p => ({ id: p.id, date: p.paidOn, ref: p.sale.invoiceNo, narration: p.paymentNote || 'Sales receipt', debit: Number(p.amount), credit: 0 })),
        ...outflow.map(p => ({ id: p.id, date: p.paidOn, ref: p.purchase.purchaseNo, narration: p.paymentNote || 'Purchase payment', debit: 0, credit: Number(p.amount) })),
      ].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    },
    "1020": async () => {
      const sales = await prisma.sale.findMany({
        where: { salesDate: dateFilter, ...(params.branchId && { branchId: params.branchId }) },
        select: { id: true, salesDate: true, invoiceNo: true, grandTotal: true, paymentDue: true },
        orderBy: { salesDate: 'asc' },
      });
      return sales.map(s => ({ id: s.id, date: s.salesDate, ref: s.invoiceNo, narration: 'Invoice raised', debit: Number(s.grandTotal), credit: Number(s.grandTotal) - Number(s.paymentDue) }));
    },
    "4010": async () => {
      const sales = await prisma.sale.findMany({
        where: { salesDate: dateFilter, ...(params.branchId && { branchId: params.branchId }) },
        select: { id: true, salesDate: true, invoiceNo: true, grandTotal: true },
        orderBy: { salesDate: 'asc' },
      });
      return sales.map(s => ({ id: s.id, date: s.salesDate, ref: s.invoiceNo, narration: 'Sale recorded', debit: 0, credit: Number(s.grandTotal) }));
    },
    "5020": async () => {
      const expenses = await prisma.expense.findMany({
        where: { expenseDate: dateFilter, ...(params.branchId && { branchId: params.branchId }) },
        select: { id: true, expenseDate: true, title: true, amount: true, category: { select: { name: true } } },
        orderBy: { expenseDate: 'asc' },
      });
      return expenses.map(e => ({ id: e.id, date: e.expenseDate, ref: e.category.name, narration: e.title, debit: Number(e.amount), credit: 0 }));
    },
  };

  const lines = await (accountMap[params.accountCode] ?? accountMap["4010"])();

  // Compute running balance
  let balance = 0;
  const withBalance = lines.map(line => {
    balance += (line.debit - line.credit);
    return { ...line, runningBalance: balance };
  });

  const totals = lines.reduce(
    (sum, l) => ({ debit: sum.debit + l.debit, credit: sum.credit + l.credit }),
    { debit: 0, credit: 0 }
  );

  return { lines: withBalance, totals };
}

// ── Balance Sheet ──────────────────────────────────────────────────────────────

export async function getBalanceSheetService(params: ReportParams) {
  const branchWhere = params.branchId ? { branchId: params.branchId } : {};

  const [salesDue, purchasesDue, salesPayments, purchasePayments, expenses, inventory] = await Promise.all([
    prisma.sale.aggregate({ where: branchWhere, _sum: { paymentDue: true } }),
    prisma.purchase.aggregate({ where: branchWhere, _sum: { paymentDue: true } }),
    prisma.salesPayment.aggregate({ _sum: { amount: true } }),
    prisma.purchasePayment.aggregate({ _sum: { amount: true } }),
    prisma.expense.aggregate({ where: branchWhere, _sum: { amount: true } }),
    prisma.product.aggregate({ where: branchWhere, _sum: { purchasePrice: true } }),
  ]);

  const cashNet        = Number(salesPayments._sum.amount ?? 0) - Number(purchasePayments._sum.amount ?? 0);
  const accountsRec    = Number(salesDue._sum.paymentDue ?? 0);
  const inventoryValue = Number(inventory._sum.purchasePrice ?? 0);
  const accountsPay    = Number(purchasesDue._sum.paymentDue ?? 0);
  const totalExpenses  = Number(expenses._sum.amount ?? 0);

  const currentAssets    = [
    { name: "Cash & Bank Balance",         amount: Math.max(0, cashNet) },
    { name: "Accounts Receivable",         amount: accountsRec },
    { name: "Inventory (at cost)",         amount: inventoryValue },
  ];
  const currentLiabilities = [
    { name: "Accounts Payable",            amount: accountsPay },
  ];

  const totalCurrentAssets = currentAssets.reduce((s, i) => s + i.amount, 0);
  const totalCurrentLiab   = currentLiabilities.reduce((s, i) => s + i.amount, 0);
  const retainedEarnings   = totalCurrentAssets - totalCurrentLiab - totalExpenses;

  return {
    assets: {
      current:    currentAssets,
      nonCurrent: [],
      totals: { current: totalCurrentAssets, nonCurrent: 0, total: totalCurrentAssets },
    },
    liabilities: {
      current:    currentLiabilities,
      nonCurrent: [],
      totals: { current: totalCurrentLiab, nonCurrent: 0, total: totalCurrentLiab },
    },
    equity: [
      { name: "Retained Earnings", amount: Math.max(0, retainedEarnings) },
    ],
    equityTotal: Math.max(0, retainedEarnings),
    grandTotal:  totalCurrentAssets,
  };
}

// ── GST Report ─────────────────────────────────────────────────────────────────

export async function getGstReportService(params: ReportParams) {
  const dateFilter = buildDateFilter(params);
  const branchWhere = params.branchId ? { branchId: params.branchId } : {};

  const [salesAgg, purchasesAgg] = await Promise.all([
    prisma.sale.aggregate({
      where: { salesDate: dateFilter, ...branchWhere },
      _sum: { grandTotal: true },
    }),
    prisma.purchase.aggregate({
      where: { purchaseDate: dateFilter, ...branchWhere },
      _sum: { totalAmount: true },
    }),
  ]);

  const totalSales     = Number(salesAgg._sum.grandTotal   ?? 0);
  const totalPurchases = Number(purchasesAgg._sum.totalAmount ?? 0);

  // Standard GST breakdown — rates applied to your actual sales/purchase totals
  const GST_RATES = [5, 12, 18];
  const breakdown = GST_RATES.map(rate => {
    // In a real system, products would have a taxRate field
    // For now, distribute proportionally (customize when you add taxRate to Product)
    const weight   = rate / GST_RATES.reduce((s, r) => s + r, 0);
    const salesAmt = totalSales * weight;
    const purchAmt = totalPurchases * weight;
    return {
      taxCode:             `GST-${rate}`,
      description:         `${rate}% GST`,
      rate,
      purchasesAmt:        purchAmt,
      purchaseTaxPaid:     purchAmt * (rate / 100),
      salesAmt:            salesAmt,
      salesTaxCollected:   salesAmt * (rate / 100),
    };
  });

  const totals = breakdown.reduce(
    (sum, item) => ({
      totalPurchasesAmt:    sum.totalPurchasesAmt    + item.purchasesAmt,
      totalInputTaxCredit:  sum.totalInputTaxCredit  + item.purchaseTaxPaid,
      totalSalesAmt:        sum.totalSalesAmt        + item.salesAmt,
      totalOutputTax:       sum.totalOutputTax       + item.salesTaxCollected,
    }),
    { totalPurchasesAmt: 0, totalInputTaxCredit: 0, totalSalesAmt: 0, totalOutputTax: 0 }
  );

  return {
    breakdown,
    totals: { ...totals, netTaxPayable: totals.totalOutputTax - totals.totalInputTaxCredit },
  };
}

// ── Helpers ────────────────────────────────────────────────────────────────────

function buildDateFilter(params: ReportParams) {
  if (!params.from && !params.to) return undefined;
  return {
    ...(params.from ? { gte: new Date(params.from.includes('T') ? params.from : `${params.from}T00:00:00.000`) } : {}),
    ...(params.to   ? { lte: new Date(params.to.includes('T') ? params.to : `${params.to}T23:59:59.999`)   } : {}),
  };
}

function buildDateWhere(params: ReportParams) {
  const f = buildDateFilter(params);
  return {
    sale:           f ? { salesDate:     f } : {},
    purchase:       f ? { purchaseDate:  f } : {},
    expense:        f ? { expenseDate:   f } : {},
    salesPayment:   f ? { paidOn:        f } : {},
    purchasePayment: f ? { paidOn:       f } : {},
  };
}

// ── Contact Report ─────────────────────────────────────────────────────────────

export interface ContactReportParams {
  page?: number;
  limit?: number;
  customerId?: string;
  supplierId?: string;
}

export async function getContactReportService(params: ContactReportParams) {
  const page = params.page ?? 1;
  const limit = params.limit ?? 10;
  const skip = (page - 1) * limit;

  const [
    suppliersList,
    customersList,
    supplierReports,
    totalSuppliers,
    customerReports,
    totalCustomers,
  ] = await Promise.all([
    prisma.supplier.findMany({
      select: { id: true, name: true },
      orderBy: { name: 'asc' },
    }),
    prisma.customer.findMany({
      select: { id: true, name: true },
      orderBy: { name: 'asc' },
    }),
    prisma.supplier.findMany({
      where: params.supplierId ? { id: params.supplierId } : undefined,
      skip,
      take: limit,
      include: {
        purchases: {
          select: { totalAmount: true, paymentDue: true },
        },
        purchaseReturns: {
          select: { totalAmount: true },
        },
        balancePayments: {
          select: { amount: true },
        },
      },
      orderBy: { id: 'asc' },
    }),
    prisma.supplier.count({
      where: params.supplierId ? { id: params.supplierId } : undefined,
    }),
    prisma.customer.findMany({
      where: params.customerId ? { id: params.customerId } : undefined,
      skip,
      take: limit,
      include: {
        sales: {
          select: { grandTotal: true, paymentDue: true },
        },
        salesReturns: {
          select: { grandTotal: true },
        },
        balancePayments: {
          select: { amount: true },
        },
      },
      orderBy: { id: 'asc' },
    }),
    prisma.customer.count({
      where: params.customerId ? { id: params.customerId } : undefined,
    }),
  ]);

  return {
    suppliersList,
    customersList,
    supplierReports,
    totalSuppliers,
    customerReports,
    totalCustomers,
  };
}