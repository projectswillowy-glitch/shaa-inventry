import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export async function getBackupSummaryService() {
  const [
    branches,
    brands,
    categories,
    products,
    productVariants,
    suppliers,
    customers,
    sales,
    purchases,
    expenses,
    stockTransfers,
    coupons,
    journalVouchers,
  ] = await Promise.all([
    prisma.branch.count(),
    prisma.brand.count(),
    prisma.productCategory.count(),
    prisma.product.count(),
    prisma.productVariant.count(),
    prisma.supplier.count(),
    prisma.customer.count(),
    prisma.sale.count(),
    prisma.purchase.count(),
    prisma.expense.count(),
    prisma.stockTransfer.count(),
    prisma.coupon.count(),
    prisma.journalVoucher.count(),
  ]);

  return {
    timestamp: new Date().toISOString(),
    counts: {
      branches,
      brands,
      categories,
      products,
      productVariants,
      suppliers,
      customers,
      sales,
      purchases,
      expenses,
      stockTransfers,
      coupons,
      journalVouchers,
    },
    totalRecords:
      branches +
      brands +
      categories +
      products +
      productVariants +
      suppliers +
      customers +
      sales +
      purchases +
      expenses +
      stockTransfers +
      coupons +
      journalVouchers,
  };
}

export async function createDatabaseBackupService() {
  const [
    branches,
    brands,
    subBrands,
    categories,
    products,
    productVariants,
    suppliers,
    customers,
    sales,
    purchases,
    expenses,
    expenseCategories,
    stockTransfers,
    coupons,
    journalVouchers,
    roles,
  ] = await Promise.all([
    prisma.branch.findMany(),
    prisma.brand.findMany(),
    prisma.subBrand.findMany(),
    prisma.productCategory.findMany(),
    prisma.product.findMany({
      include: {
        variants: true,
        category: true,
        brand: true,
        subBrand: true,
      },
    }),
    prisma.productVariant.findMany({
      include: {
        attributes: true,
      },
    }),
    prisma.supplier.findMany(),
    prisma.customer.findMany(),
    prisma.sale.findMany({
      include: {
        items: true,
        payments: true,
      },
      orderBy: { createdAt: 'desc' },
      take: 10000,
    }),
    prisma.purchase.findMany({
      include: {
        items: true,
        payments: true,
      },
      orderBy: { createdAt: 'desc' },
      take: 10000,
    }),
    prisma.expense.findMany({
      include: {
        category: true,
      },
      orderBy: { createdAt: 'desc' },
      take: 5000,
    }),
    prisma.expenseCategory.findMany(),
    prisma.stockTransfer.findMany({
      include: {
        items: true,
      },
      orderBy: { createdAt: 'desc' },
      take: 2000,
    }),
    prisma.coupon.findMany({
      include: {
        redemptions: true,
      },
    }),
    prisma.journalVoucher.findMany({
      include: {
        lines: true,
      },
      orderBy: { createdAt: 'desc' },
      take: 5000,
    }),
    prisma.role.findMany({
      include: {
        permissions: {
          include: {
            permission: true,
          },
        },
      },
    }),
  ]);

  return {
    system: 'Shaa Calicut Textile POS & Inventory System',
    version: '1.0.0',
    generatedAt: new Date().toISOString(),
    summary: {
      branches: branches.length,
      brands: brands.length,
      subBrands: subBrands.length,
      categories: categories.length,
      products: products.length,
      productVariants: productVariants.length,
      suppliers: suppliers.length,
      customers: customers.length,
      sales: sales.length,
      purchases: purchases.length,
      expenses: expenses.length,
      stockTransfers: stockTransfers.length,
      coupons: coupons.length,
      journalVouchers: journalVouchers.length,
      roles: roles.length,
    },
    tables: {
      branches,
      brands,
      subBrands,
      categories,
      products,
      productVariants,
      suppliers,
      customers,
      sales,
      purchases,
      expenses,
      expenseCategories,
      stockTransfers,
      coupons,
      journalVouchers,
      roles,
    },
  };
}

