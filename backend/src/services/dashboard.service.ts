// src/services/dashboard.service.ts
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

// ── Helpers ──────────────────────────────────────────────────────────────────

function startOfDay(date: Date): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

function endOfDay(date: Date): Date {
  const d = new Date(date);
  d.setHours(23, 59, 59, 999);
  return d;
}

function startOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1, 0, 0, 0, 0);
}

function nDaysAgo(n: number): Date {
  const d = new Date();
  d.setDate(d.getDate() - n);
  d.setHours(0, 0, 0, 0);
  return d;
}

// ── Stats ────────────────────────────────────────────────────────────────────

export async function getDashboardStatsService(branchId?: string) {
  const branchFilter = branchId ? { branchId } : {};
  const today        = new Date();
  const todayStart   = startOfDay(today);
  const todayEnd     = endOfDay(today);
  const monthStart   = startOfMonth(today);
  const weekAgo      = nDaysAgo(7);

  const [
    totalSuppliers,
    totalCustomers,
    totalProducts,
    lowStockItems,
    recentProducts,
    recentSuppliers,
    totalSaleAgg,
    totalPurchaseAgg,
    totalExpenseAgg,
    totalSalesReturnAgg,
    totalPurchaseReturnAgg,
  ] = await Promise.all([
    prisma.supplier.count({ where: branchFilter }),
    prisma.customer.count({ where: branchFilter }),
    prisma.product.count({ where: branchFilter }),
    prisma.product.count({ where: { ...branchFilter, stock: { lte: 10 } } }),
    prisma.product.count({ where: { ...branchFilter, createdAt: { gte: weekAgo } } }),
    prisma.supplier.count({ where: { ...branchFilter, createdAt: { gte: weekAgo } } }),
    prisma.sale.aggregate({
      where: { ...branchFilter },
      _sum: { grandTotal: true },
    }),
    prisma.purchase.aggregate({
      where: { ...branchFilter },
      _sum: { totalAmount: true },
    }),
    prisma.expense.aggregate({
      where: { ...branchFilter },
      _sum: { amount: true },
    }),
    prisma.salesReturn.aggregate({
      where: { ...branchFilter },
      _sum: { grandTotal: true },
    }),
    prisma.purchaseReturn.aggregate({
      where: { ...branchFilter },
      _sum: { totalAmount: true },
    }),
  ]);

  return {
    stats: {
      totalSuppliers,
      totalCustomers,
      totalProducts,
      lowStockItems,
      recentProducts,
      recentSuppliers,
      totalSaleAmount:           Number(totalSaleAgg._sum.grandTotal          ?? 0),
      totalPurchaseAmount:       Number(totalPurchaseAgg._sum.totalAmount      ?? 0),
      totalExpenseAmount:        Number(totalExpenseAgg._sum.amount            ?? 0),
      totalSalesReturnAmount:    Number(totalSalesReturnAgg._sum.grandTotal    ?? 0),
      totalPurchaseReturnAmount: Number(totalPurchaseReturnAgg._sum.totalAmount ?? 0),
    },
    recentActivity: {
      newProducts: {
        count:       recentProducts,
        description: `${recentProducts} new product${recentProducts !== 1 ? 's' : ''} added this week`,
      },
      suppliersAdded: {
        count:       recentSuppliers,
        description: `${recentSuppliers} new supplier${recentSuppliers !== 1 ? 's' : ''} onboarded this week`,
      },
    },
  };
}

// ── Monthly data (last 30 days, day-by-day) ──────────────────────────────────

export async function getMonthlyDataService(branchId?: string) {
  const branchFilter = branchId ? { branchId } : {};
  const from         = nDaysAgo(29);
  const to           = endOfDay(new Date());

  const [salesRows, purchaseRows] = await Promise.all([
    prisma.sale.groupBy({
      by:      ['salesDate'],
      where:   { ...branchFilter, salesDate: { gte: from, lte: to } },
      _sum:    { grandTotal: true },
      orderBy: { salesDate: 'asc' },
    }),
    prisma.purchase.groupBy({
      by:      ['purchaseDate'],
      where:   { ...branchFilter, purchaseDate: { gte: from, lte: to } },
      _sum:    { totalAmount: true },
      orderBy: { purchaseDate: 'asc' },
    }),
  ]);

  // Index by date string
  const salesMap    = new Map<string, number>();
  const purchaseMap = new Map<string, number>();

  for (const row of salesRows) {
    const key = row.salesDate.toISOString().split('T')[0];
    salesMap.set(key, Number(row._sum.grandTotal ?? 0));
  }
  for (const row of purchaseRows) {
    const key = row.purchaseDate.toISOString().split('T')[0];
    purchaseMap.set(key, Number(row._sum.totalAmount ?? 0));
  }

  // Build a continuous 30-day array (fill gaps with 0)
  const data: { date: string; sales: number; purchases: number }[] = [];
  for (let i = 29; i >= 0; i--) {
    const d   = new Date();
    d.setDate(d.getDate() - i);
    const key = d.toISOString().split('T')[0];
    data.push({
      date:      key,
      sales:     salesMap.get(key)    ?? 0,
      purchases: purchaseMap.get(key) ?? 0,
    });
  }

  return data;
}

// ── Optimised dashboard (single comprehensive query bundle) ──────────────────

export async function getOptimizedDashboardService(branchId?: string) {
  const branchFilter = branchId ? { branchId } : {};
  const today        = new Date();
  const todayStart   = startOfDay(today);
  const todayEnd     = endOfDay(today);
  const monthStart   = startOfMonth(today);
  const weekAgo      = nDaysAgo(7);
  const fifteenAgo   = nDaysAgo(14);
  const yesterdayStart = nDaysAgo(1);

  const [
    // Counts
    totalSuppliers,
    totalCustomers,
    totalProducts,
    lowStockItems,
    recentProducts,
    recentSuppliers,

    // Today aggregates
    todaysSalesAgg,
    todaysSalesCount,
    todaysPurchasesAgg,
    todaysPurchasesCount,

    // Yesterday sales (for dynamic growth percentage)
    yesterdaySalesAgg,

    // Charts (last 15 days)
    monthlySales,
    monthlyPurchases,

    // Recent transactions
    recentSales,
    recentPurchases,

    // Top performers
    topProducts,
    topSuppliers,
    topCustomers,

    // Stock
    stockLevels,

    // Outstanding
    outstandingSales,

    // Pending POs
    pendingPOs,

    // Branch performance (cross-branch weekly comparison)
    branchSalesThisWeek,
    branchSalesLastWeek,
    allBranches,

    // Real notifications sources
    recentCustomers,
    recentPaidSales,
    recentExpenses,

    // Brand sales breakdown
    brandSaleItems,
  ] = await Promise.all([
    prisma.supplier.count({ where: branchFilter }),
    prisma.customer.count({ where: branchFilter }),
    prisma.product.count({ where: branchFilter }),
    prisma.product.count({ where: { ...branchFilter, stock: { lte: 10 } } }),
    prisma.product.count({ where: { ...branchFilter, createdAt: { gte: weekAgo } } }),
    prisma.supplier.count({ where: { ...branchFilter, createdAt: { gte: weekAgo } } }),

    // Today sales
    prisma.sale.aggregate({
      where: { ...branchFilter, salesDate: { gte: todayStart, lte: todayEnd } },
      _sum: { grandTotal: true },
    }),
    prisma.sale.count({
      where: { ...branchFilter, salesDate: { gte: todayStart, lte: todayEnd } },
    }),

    // Today purchases
    prisma.purchase.aggregate({
      where: { ...branchFilter, purchaseDate: { gte: todayStart, lte: todayEnd } },
      _sum: { totalAmount: true },
    }),
    prisma.purchase.count({
      where: { ...branchFilter, purchaseDate: { gte: todayStart, lte: todayEnd } },
    }),

    // Yesterday sales
    prisma.sale.aggregate({
      where: { ...branchFilter, salesDate: { gte: yesterdayStart, lt: todayStart } },
      _sum: { grandTotal: true },
    }),

    // Monthly chart — sales grouped by day
    prisma.sale.groupBy({
      by:      ['salesDate'],
      where:   { ...branchFilter, salesDate: { gte: fifteenAgo } },
      _sum:    { grandTotal: true },
      orderBy: { salesDate: 'asc' },
    }),

    // Monthly chart — purchases grouped by day
    prisma.purchase.groupBy({
      by:      ['purchaseDate'],
      where:   { ...branchFilter, purchaseDate: { gte: fifteenAgo } },
      _sum:    { totalAmount: true },
      orderBy: { purchaseDate: 'asc' },
    }),

    // Recent sales (5) with payment status
    prisma.sale.findMany({
      where:   branchFilter,
      orderBy: { salesDate: 'desc' },
      take:    5,
      select: {
        id:            true,
        invoiceNo:     true,
        salesDate:     true,
        grandTotal:    true,
        paymentStatus: true,
        paymentDue:    true,
        customer:      { select: { name: true } },
        items: {
          take:   1,
          select: { product: { select: { productName: true } }, quantity: true },
        },
      },
    }),

    // Recent purchases (5)
    prisma.purchase.findMany({
      where:   branchFilter,
      orderBy: { purchaseDate: 'desc' },
      take:    5,
      select: {
        id:            true,
        purchaseNo:    true,
        purchaseDate:  true,
        totalAmount:   true,
        paymentStatus: true,
        paymentDue:    true,
        supplier:      { select: { name: true } },
        items: {
          take:   1,
          select: { product: { select: { productName: true } }, quantity: true },
        },
      },
    }),

    // Top products by quantity sold (month)
    prisma.saleItem.groupBy({
      by:      ['productId'],
      where:   { sale: { ...branchFilter, salesDate: { gte: monthStart } } },
      _sum:    { quantity: true },
      orderBy: { _sum: { quantity: 'desc' } },
      take:    5,
    }),

    // Top suppliers by purchase amount (month)
    prisma.purchase.groupBy({
      by:      ['supplierId'],
      where:   { ...branchFilter, purchaseDate: { gte: monthStart } },
      _sum:    { totalAmount: true },
      orderBy: { _sum: { totalAmount: 'desc' } },
      take:    5,
    }),

    // Top customers by sale amount (month)
    prisma.sale.groupBy({
      by:      ['customerId'],
      where:   { ...branchFilter, salesDate: { gte: monthStart } },
      _sum:    { grandTotal: true },
      orderBy: { _sum: { grandTotal: 'desc' } },
      take:    5,
    }),

    // Stock levels (sorted asc for low-stock-first)
    prisma.product.findMany({
      where:   branchFilter,
      orderBy: { stock: 'asc' },
      take:    10,
      select:  { id: true, productName: true, stock: true, purchasePrice: true, updatedAt: true },
    }),

    // Outstanding sales (paymentDue > 0)
    prisma.sale.aggregate({
      where: { ...branchFilter, paymentStatus: { in: ['PENDING', 'PARTIAL'] } },
      _sum:  { paymentDue: true },
      _count: { id: true },
    }),

    // Pending purchase orders (unpaid or partially paid)
    prisma.purchase.findMany({
      where:   { ...branchFilter, paymentStatus: { in: ['PENDING', 'PARTIAL'] } },
      orderBy: { purchaseDate: 'desc' },
      take:    5,
      select: {
        id:            true,
        purchaseNo:    true,
        totalAmount:   true,
        paymentDue:    true,
        paymentStatus: true,
        supplier:      { select: { name: true } },
      },
    }),

    // Branch sales this week
    prisma.sale.groupBy({
      by:      ['branchId'],
      where:   { salesDate: { gte: weekAgo } },
      _sum:    { grandTotal: true },
    }),

    // Branch sales last week
    prisma.sale.groupBy({
      by:      ['branchId'],
      where:   { salesDate: { gte: fifteenAgo, lt: weekAgo } },
      _sum:    { grandTotal: true },
    }),

    // All active branches
    prisma.branch.findMany({
      select: { id: true, name: true },
    }),

    // New customers in last 48h
    prisma.customer.findMany({
      where:   { ...branchFilter, createdAt: { gte: new Date(Date.now() - 172800000) } },
      orderBy: { createdAt: 'desc' },
      take:    3,
      select:  { id: true, name: true, createdAt: true },
    }),

    // Recently paid large sales
    prisma.sale.findMany({
      where:   { ...branchFilter, paymentStatus: 'PAID', grandTotal: { gte: 1000 }, salesDate: { gte: weekAgo } },
      orderBy: { salesDate: 'desc' },
      take:    3,
      select: {
        id:         true,
        invoiceNo:  true,
        grandTotal: true,
        salesDate:  true,
        payments:   { orderBy: { paidOn: 'desc' }, take: 1, select: { paymentMethod: true } },
      },
    }),

    // Recent expenses
    prisma.expense.findMany({
      where:   branchFilter,
      orderBy: { expenseDate: 'desc' },
      take:    5,
      select: {
        id:       true,
        title:    true,
        amount:   true,
        category: { select: { name: true } },
      },
    }),

    // Brand sales breakdown
    prisma.saleItem.findMany({
      where:   branchId ? { sale: { branchId } } : {},
      select: {
        total:    true,
        quantity: true,
        product: {
          select: {
            brand:    { select: { id: true, name: true } },
            subBrand: { select: { id: true, name: true } },
          },
        },
      },
    }),
  ]);

  // ── Branch performance calculation ──────────────────────────────────────────
  const lastWeekMap = new Map(
    branchSalesLastWeek.map((r) => [r.branchId, Number(r._sum.grandTotal ?? 0)])
  );
  const branchPerformance = allBranches.map((branch) => {
    const thisWeek = branchSalesThisWeek.find((r) => r.branchId === branch.id);
    const curr  = Number(thisWeek?._sum?.grandTotal ?? 0);
    const prev  = lastWeekMap.get(branch.id) ?? 0;
    const pct   = prev > 0 ? Math.min(Math.round((curr / prev) * 100), 150) : (curr > 0 ? 100 : 0);
    return { id: branch.id, name: branch.name, pct, curr, prev };
  })
  .filter((b) => b.curr > 0 || b.prev > 0)
  .sort((a, b) => b.pct - a.pct)
  .slice(0, 4);

  // ── Brand-wise performance calculation ──────────────────────────────────────────
  const brandSalesMap = new Map<string, { id: string; name: string; revenue: number; units: number }>();
  let totalBrandRevenue = 0;
  for (const item of (brandSaleItems as any[] || [])) {
    const brandName = item.product?.subBrand?.name || item.product?.brand?.name || 'General';
    const brandId   = item.product?.subBrand?.id || item.product?.brand?.id || 'gen';
    const rev       = Number(item.total ?? 0);
    const qty       = Number(item.quantity ?? 0);
    totalBrandRevenue += rev;

    const existing = brandSalesMap.get(brandId) || { id: brandId, name: brandName, revenue: 0, units: 0 };
    existing.revenue += rev;
    existing.units += qty;
    brandSalesMap.set(brandId, existing);
  }

  const brandPerformance = Array.from(brandSalesMap.values())
    .sort((a, b) => b.revenue - a.revenue)
    .map((b) => ({
      id:      b.id,
      name:    b.name,
      revenue: b.revenue,
      units:   b.units,
      pct:     totalBrandRevenue > 0 ? Math.round((b.revenue / totalBrandRevenue) * 100) : 0,
    }))
    .slice(0, 6);

  // ── Dynamic sales growth calculation vs yesterday ───────────────────────────
  const todaysSalesNum = Number(todaysSalesAgg._sum.grandTotal ?? 0);
  const yesterdaySalesNum = Number(yesterdaySalesAgg._sum.grandTotal ?? 0);
  const salesDiff = todaysSalesNum - yesterdaySalesNum;
  const salesGrowthPct = yesterdaySalesNum > 0
    ? Number(((salesDiff / yesterdaySalesNum) * 100).toFixed(1))
    : (todaysSalesNum > 0 ? 100 : 0);

  // ── Hydrate top-product / supplier / customer IDs ───────────────────────────

  const [topProductDetails, topSupplierDetails, topCustomerDetails] = await Promise.all([
    topProducts.length
      ? prisma.product.findMany({
          where:  { id: { in: topProducts.map((p) => p.productId) } },
          select: { id: true, productName: true, stock: true },
        })
      : Promise.resolve([]),

    topSuppliers.length
      ? prisma.supplier.findMany({
          where:  { id: { in: topSuppliers.map((s) => s.supplierId) } },
          select: { id: true, name: true, phone: true },
        })
      : Promise.resolve([]),

    topCustomers.length
      ? prisma.customer.findMany({
          where:  { id: { in: topCustomers.map((c) => c.customerId) } },
          select: { id: true, name: true, phone: true },
        })
      : Promise.resolve([]),
  ]);

  const productMap  = new Map(topProductDetails.map((p)  => [p.id, p]));
  const supplierMap = new Map(topSupplierDetails.map((s)  => [s.id, s]));
  const customerMap = new Map(topCustomerDetails.map((c)  => [c.id, c]));

  return {
    // Summary counts
    totalSuppliers,
    totalCustomers,
    totalProducts,
    lowStockItems,
    recentProducts,
    recentSuppliers,

    // Today
    todaysSales:          todaysSalesNum,
    todaysSalesCount,
    todaysPurchases:      Number(todaysPurchasesAgg._sum.totalAmount ?? 0),
    todaysPurchasesCount,

    // Yesterday & dynamic growth
    yesterdaySales:       yesterdaySalesNum,
    salesGrowthPct,

    // Branch & Brand Performance
    branchPerformance,
    brandPerformance,

    // Charts
    monthlySales,
    monthlyPurchases,

    // Recent transactions
    recentSales: recentSales.map((s) => ({
      ...s,
      grandTotal: Number(s.grandTotal),
      paymentDue: Number(s.paymentDue),
    })),
    recentPurchases: recentPurchases.map((p) => ({
      ...p,
      totalAmount: Number(p.totalAmount),
      paymentDue:  Number(p.paymentDue),
    })),

    // Pending POs
    pendingPOs: pendingPOs.map((p) => ({
      ...p,
      totalAmount: Number(p.totalAmount),
      paymentDue:  Number(p.paymentDue),
    })),

    // Real Notification sources
    recentCustomers,
    recentPaidSales: recentPaidSales.map((s) => ({
      ...s,
      grandTotal: Number(s.grandTotal),
    })),
    recentExpenses: recentExpenses.map((e) => ({
      ...e,
      amount: Number(e.amount),
    })),

    // Top performers (enriched)
    topProducts: topProducts.map((p) => ({
      productId: p.productId,
      _sum:      { quantity: p._sum.quantity },
      product:   productMap.get(p.productId) ?? null,
    })),
    topSuppliers: topSuppliers.map((s) => ({
      supplierId: s.supplierId,
      _sum:       { totalAmount: Number(s._sum.totalAmount ?? 0) },
      supplier:   supplierMap.get(s.supplierId) ?? null,
    })),
    topCustomers: topCustomers.map((c) => ({
      customerId: c.customerId,
      _sum:       { grandTotal: Number(c._sum.grandTotal ?? 0) },
      customer:   customerMap.get(c.customerId) ?? null,
    })),

    // Stock
    stockLevels: stockLevels.map((p) => ({
      ...p,
      purchasePrice: Number(p.purchasePrice),
    })),

    // Outstanding
    totalOutstanding: Number(outstandingSales._sum.paymentDue ?? 0),
    outstandingCount: outstandingSales._count.id,
  };
}
