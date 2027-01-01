import 'dotenv/config';
import { PaymentMethod, Prisma, PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const mainBranch = 'branch-calicut-main';
const secondBranch = 'demo-branch-kochi';
const today = new Date();

function daysAgo(days: number) {
  const date = new Date(today);
  date.setUTCDate(date.getUTCDate() - days);
  return date;
}

async function seedCatalog(tx: Prisma.TransactionClient, passwordHash: string) {
  await tx.branch.createMany({
    data: [{ id: secondBranch, name: 'Shaa Kochi – Demo Store', email: 'kochi@example.test' }],
    skipDuplicates: true,
  });

  const staffRoles = await tx.role.findMany({
    where: { name: { in: ['store_manager', 'purchase_manager', 'billing_staff', 'accountant'] } },
  });
  if (staffRoles.length !== 4) throw new Error('Run npm run db:seed to create the base roles first.');

  await tx.role.createMany({
    data: [{
      id: 'demo-role-retired',
      name: 'demo_retired_cashier',
      description: 'Demo role for a retired position',
      color: 'BLUE',
      status: 'INACTIVE',
    }],
    skipDuplicates: true,
  });
  const staff = staffRoles.map(({ id: roleId, name: role }) => ({
    id: `demo-user-${role}`,
    email: `${role}@shaa.example.test`,
    name: `Demo ${role.replace(/_/g, ' ')}`,
    passwordHash,
    roleId,
    branchId: role === 'store_manager' ? secondBranch : mainBranch,
  }));
  await tx.user.createMany({
    data: [...staff, {
      ...staff[0],
      id: 'demo-user-inactive',
      email: 'inactive@shaa.example.test',
      name: 'Demo inactive staff',
      status: 'INACTIVE',
    }],
    skipDuplicates: true,
  });
  await tx.brand.createMany({
    data: [
      { id: 'demo-brand-malabar', name: 'Demo Malabar Looms' },
      { id: 'demo-brand-coast', name: 'Demo Coast & Cloth' },
    ],
    skipDuplicates: true,
  });
  await tx.subBrand.createMany({
    data: [{ id: 'demo-subbrand-everyday', brandId: 'demo-brand-malabar', name: 'Everyday Cotton' }],
    skipDuplicates: true,
  });
  await tx.productCategory.createMany({
    data: [
      { id: 'demo-category-shirting', name: 'Demo Shirting' },
      { id: 'demo-category-textiles', name: 'Demo Home Textiles' },
    ],
    skipDuplicates: true,
  });
  await tx.product.createMany({
    data: [
      { id: 'demo-product-shirt', sku: 'DEMO-SHIRT-CAL', productName: 'Demo Cotton Shirt', branchId: mainBranch, brandId: 'demo-brand-malabar', subBrandId: 'demo-subbrand-everyday', categoryId: 'demo-category-shirting', stock: 96, purchasePrice: 300, sellingPrice: 500, hsl: '6205' },
      { id: 'demo-product-shirt-kochi', sku: 'DEMO-SHIRT-KOC', productName: 'Demo Cotton Shirt', branchId: secondBranch, brandId: 'demo-brand-malabar', subBrandId: 'demo-subbrand-everyday', categoryId: 'demo-category-shirting', stock: 54, purchasePrice: 300, sellingPrice: 500, hsl: '6205' },
      { id: 'demo-product-towel', sku: 'DEMO-TOWEL', productName: 'Demo Handloom Towel', branchId: mainBranch, brandId: 'demo-brand-coast', categoryId: 'demo-category-textiles', stock: 3, purchasePrice: 150, sellingPrice: 250 },
      { id: 'demo-product-linen', sku: 'DEMO-LINEN', productName: 'Demo Linen Fabric', branchId: secondBranch, brandId: 'demo-brand-coast', categoryId: 'demo-category-textiles', unit: 'm', stock: 0, purchasePrice: 200, sellingPrice: 360 },
    ],
    skipDuplicates: true,
  });
  const variations = [
    { id: 'demo-variation-size', name: 'Demo Size' },
    { id: 'demo-variation-colour', name: 'Demo Colour' },
  ];
  await tx.variation.createMany({ data: variations, skipDuplicates: true });
  await tx.variationValue.createMany({
    data: [
      { id: 'demo-value-medium', variationId: 'demo-variation-size', value: 'M' },
      { id: 'demo-value-large', variationId: 'demo-variation-size', value: 'L' },
      { id: 'demo-value-blue', variationId: 'demo-variation-colour', value: 'Navy' },
      { id: 'demo-value-white', variationId: 'demo-variation-colour', value: 'White' },
    ],
    skipDuplicates: true,
  });
  await tx.productVariation.createMany({
    data: variations.map(({ id: variationId }) => ({ productId: 'demo-product-shirt', variationId })),
    skipDuplicates: true,
  });
  const variants = [
    { id: 'demo-variant-shirt-blue', sku: 'DEMO-SHIRT-NAVY-M', variantName: 'Navy / M', stock: 96, size: 'demo-value-medium', colour: 'demo-value-blue' },
    { id: 'demo-variant-shirt-white', sku: 'DEMO-SHIRT-WHITE-L', variantName: 'White / L', stock: 0, size: 'demo-value-large', colour: 'demo-value-white' },
  ];
  await tx.productVariant.createMany({
    data: variants.map(({ size, colour, ...variant }) => ({
      ...variant, productId: 'demo-product-shirt', purchasePrice: 300, sellingPrice: 500,
    })),
    skipDuplicates: true,
  });
  await tx.productVariantAttribute.createMany({
    data: variants.flatMap(({ id: variantId, size, colour }) => ([
      { variantId, variationId: 'demo-variation-size', valueId: size },
      { variantId, variationId: 'demo-variation-colour', valueId: colour },
    ])),
    skipDuplicates: true,
  });
}

async function seedTrade(tx: Prisma.TransactionClient) {
  await tx.customer.createMany({
    data: [
      { id: 'demo-customer-counter', name: 'Demo Counter Customer', branchId: mainBranch },
      { id: 'demo-customer-retail', name: 'Demo Retail Account', branchId: mainBranch, email: 'retail@example.test', openingBalance: 1250 },
      { id: 'demo-customer-kochi', name: 'Demo Kochi Buyer', branchId: secondBranch, email: 'kochi-buyer@example.test' },
    ],
    skipDuplicates: true,
  });
  await tx.supplier.createMany({
    data: [
      {
        id: 'demo-supplier-looms', SupplierId: 'DEMO-SUP-001', name: 'Demo Loom Supply',
        branchId: mainBranch, email: 'looms@example.test', openingBalance: 1800,
        bankName: 'Demo Bank', bankBranchName: 'Calicut', accountHolderName: 'Demo Loom Supply',
        accountNumber: '000000000000', ifscCode: 'DEMO0000000', bankNotes: 'Sample details for display',
      },
      { id: 'demo-supplier-kochi', SupplierId: 'DEMO-SUP-002', name: 'Demo Kochi Wholesale', branchId: secondBranch },
    ],
    skipDuplicates: true,
  });
  await tx.coupon.createMany({
    data: [
      { id: 'demo-coupon-welcome', code: 'DEMO10', branchId: mainBranch, type: 'PERCENTAGE', value: 10, minCartValue: 500, status: 'ACTIVE', startDate: daysAgo(30), endDate: daysAgo(-365) },
      { id: 'demo-coupon-fixed', code: 'DEMO50', branchId: secondBranch, type: 'FIXED_AMOUNT', value: 50, minCartValue: 400, status: 'ACTIVE', startDate: daysAgo(30), endDate: daysAgo(-365) },
      { id: 'demo-coupon-expired', code: 'DEMOEXPIRED', branchId: mainBranch, type: 'PERCENTAGE', value: 15, status: 'EXPIRED', startDate: daysAgo(90), endDate: daysAgo(30) },
      { id: 'demo-coupon-disabled', code: 'DEMODISABLED', branchId: mainBranch, type: 'FIXED_AMOUNT', value: 75, status: 'DISABLED', startDate: daysAgo(30), endDate: daysAgo(-365) },
    ],
    skipDuplicates: true,
  });

  const trades: { key: string; age: number; method: PaymentMethod; kochi?: boolean }[] = [
    { key: 'coupon', age: 0, method: 'CASH' },
    { key: 'partial', age: 2, method: 'UPI' },
    { key: 'pending', age: 1, method: 'CASH' },
    { key: 'card', age: 4, method: 'CARD', kochi: true },
    { key: 'bank', age: 8, method: 'BANK_TRANSFER' },
    { key: 'cheque', age: 40, method: 'CHEQUE', kochi: true },
    { key: 'other', age: 75, method: 'OTHER' },
  ];

  for (const { key, age, method, kochi } of trades) {
    const branchId = kochi ? secondBranch : mainBranch;
    const customerId = kochi ? 'demo-customer-kochi' : key === 'partial' || key === 'pending'
      ? 'demo-customer-retail' : 'demo-customer-counter';
    const supplierId = kochi ? 'demo-supplier-kochi' : 'demo-supplier-looms';
    const productId = kochi ? 'demo-product-shirt-kochi' : 'demo-product-shirt';
    const saleDate = daysAgo(age);
    const purchaseDate = daysAgo(age + 1);
    const saleId = `demo-sale-${key}`;
    const purchaseId = `demo-purchase-${key}`;
    const discountAmount = key === 'coupon' ? 100 : 0;
    const grandTotal = 1000 - discountAmount;
    const totalAmount = 3000;
    const salePaid = key === 'partial' ? 400 : key === 'pending' ? 0 : grandTotal;
    const purchasePaid = key === 'partial' ? 1200 : key === 'pending' ? 0 : totalAmount;
    const paymentStatus = key === 'partial' ? 'PARTIAL' : key === 'pending' ? 'PENDING' : 'PAID';

    await tx.sale.upsert({
      where: { id: saleId },
      update: {},
      create: {
        id: saleId, invoiceNo: `DEMO-INV-${key.toUpperCase()}`, salesDate: saleDate, createdAt: saleDate,
        customerId, branchId, salesmanId: kochi ? 'demo-user-store_manager' : 'demo-user-billing_staff',
        grandTotal, discountAmount, paymentStatus,
        paymentDue: grandTotal - salePaid - (key === 'partial' ? 100 : 0),
        items: { create: [{
          productId, variantId: kochi ? null : 'demo-variant-shirt-blue',
          quantity: 2, unitPrice: 500, subtotal: 1000, total: 1000, purchasePrice: 300,
        }] },
        ...(salePaid > 0 && {
          payments: { create: [{ amount: salePaid, paymentMethod: method, paidOn: saleDate, dueDate: key === 'partial' ? daysAgo(-14) : null }] },
        }),
      },
    });
    await tx.purchase.upsert({
      where: { id: purchaseId },
      update: {},
      create: {
        id: purchaseId, purchaseNo: `DEMO-PO-${key.toUpperCase()}`, purchaseDate, createdAt: purchaseDate,
        supplierId, branchId, totalAmount, paymentStatus,
        paymentDue: totalAmount - purchasePaid - (key === 'partial' ? 200 : 0),
        items: { create: [{ productId, quantity: 10, unitPrice: 300, total: totalAmount }] },
        ...(purchasePaid > 0 && {
          payments: { create: [{ amount: purchasePaid, paymentMethod: method, paidOn: purchaseDate, dueDate: key === 'partial' ? daysAgo(-14) : null }] },
        }),
      },
    });
  }

  await tx.couponRedemption.createMany({
    data: [{ couponId: 'demo-coupon-welcome', saleId: 'demo-sale-coupon', redeemedAt: today }],
    skipDuplicates: true,
  });
  await tx.balancePayment.createMany({
    data: [
      { id: 'demo-balance-customer', transactionType: 'CUSTOMER', customerId: 'demo-customer-retail', amount: 100, paidOn: today, paymentMethod: 'UPI', paymentNote: 'Demo instalment on DEMO-INV-PARTIAL' },
      { id: 'demo-balance-supplier', transactionType: 'SUPPLIER', supplierId: 'demo-supplier-looms', amount: 200, paidOn: today, paymentMethod: 'BANK_TRANSFER', paymentNote: 'Demo instalment on DEMO-PO-PARTIAL' },
    ],
    skipDuplicates: true,
  });
}

async function seedInventoryHistory(tx: Prisma.TransactionClient) {
  const receipts = [
    { status: 'VERIFIED', key: 'coupon', age: 0, receivedQty: 10, notes: 'Complete delivery' },
    { status: 'DRAFT', key: 'partial', age: 2, receivedQty: 8, notes: 'Awaiting count of two pieces' },
    { status: 'REJECTED', key: 'pending', age: 1, receivedQty: 0, notes: 'Shipment did not match purchase order' },
  ] as const;
  for (const { status, key, age, receivedQty, notes } of receipts) {
    const grnNo = `DEMO-GRN-${status}`;
    await tx.gRN.upsert({
      where: { grnNo },
      update: {},
      create: {
        grnNo, purchaseId: `demo-purchase-${key}`, supplierId: 'demo-supplier-looms',
        branchId: mainBranch, receivedDate: daysAgo(age), status, notes,
        items: { create: [{ productId: 'demo-product-shirt', orderedQty: 10, receivedQty, unitPrice: 300, total: receivedQty * 300 }] },
      },
    });
  }

  const returns = [
    { refundMethod: 'ORIGINAL', key: 'bank', age: 6, reason: 'Wrong colour ordered' },
    { refundMethod: 'CASH', key: 'other', age: 65, reason: 'Customer returned an unopened item' },
    { refundMethod: 'CREDIT', key: 'partial', age: 0, reason: 'Wrong size returned for store credit' },
  ] as const;
  for (const { refundMethod, key, age, reason } of returns) {
    const returnNo = `DEMO-SR-${refundMethod}`;
    await tx.salesReturn.upsert({
      where: { returnNo },
      update: {},
      create: {
        returnNo, returnDate: daysAgo(age), saleId: `demo-sale-${key}`,
        customerId: key === 'partial' ? 'demo-customer-retail' : 'demo-customer-counter',
        branchId: mainBranch, refundMethod, reason, grandTotal: 500,
        items: { create: [{ productId: 'demo-product-shirt', quantity: 1, unitPrice: 500, subtotal: 500, total: 500 }] },
      },
    });
  }

  await tx.purchaseReturn.upsert({
    where: { returnNo: 'DEMO-PR-001' },
    update: {},
    create: {
      returnNo: 'DEMO-PR-001', returnDate: daysAgo(3), purchaseId: 'demo-purchase-card',
      supplierId: 'demo-supplier-kochi', branchId: secondBranch, totalAmount: 600,
      items: { create: [{ productId: 'demo-product-shirt-kochi', quantity: 2, unitPrice: 300, total: 600 }] },
    },
  });

  const transfers = [
    { status: 'COMPLETED', note: 'Replenished Kochi stock', age: 4 },
    { status: 'PENDING', note: 'Packed and awaiting dispatch', age: 1 },
    { status: 'CANCELLED', note: 'Shipment cancelled before dispatch', age: 9 },
  ] as const;
  for (const { status, note, age } of transfers) {
    const transferNo = `DEMO-TRF-${status}`;
    await tx.stockTransfer.upsert({
      where: { transferNo },
      update: {},
      create: {
        transferNo, transferDate: daysAgo(age), fromBranchId: mainBranch, toBranchId: secondBranch,
        status, note, items: { create: [{ productId: 'demo-product-shirt', quantity: 5 }] },
      },
    });
  }
}

async function seedAccountingAndSettings(tx: Prisma.TransactionClient) {
  await tx.expenseCategory.createMany({
    data: [
      { id: 'demo-expense-category-utilities', name: 'Demo Utilities' },
      { id: 'demo-expense-category-freight', name: 'Demo Freight' },
    ],
    skipDuplicates: true,
  });
  await tx.expense.createMany({
    data: [
      { id: 'demo-expense-power', title: 'Demo Electricity Bill', amount: 2100, expenseDate: daysAgo(0), branchId: mainBranch, categoryId: 'demo-expense-category-utilities' },
      { id: 'demo-expense-courier', title: 'Demo Local Courier', amount: 350, expenseDate: daysAgo(3), branchId: secondBranch, categoryId: 'demo-expense-category-freight' },
      { id: 'demo-expense-delivery', title: 'Demo Delivery Charges', amount: 950, expenseDate: daysAgo(42), branchId: mainBranch, categoryId: 'demo-expense-category-freight' },
    ],
    skipDuplicates: true,
  });
  const vouchers = [
    { status: 'POSTED', narration: 'Demo owner capital contribution', amount: 10000, debitCode: '1010', debitName: 'Cash in Hand', creditCode: '3010', creditName: 'Owner Capital', age: 7 },
    { status: 'DRAFT', narration: 'Demo bank deposit awaiting approval', amount: 2500, debitCode: '1020', debitName: 'Bank Account', creditCode: '1010', creditName: 'Cash in Hand', age: 0 },
    { status: 'REVERSED', narration: 'Demo duplicate capital entry, reversed', amount: 10000, debitCode: '1010', debitName: 'Cash in Hand', creditCode: '3010', creditName: 'Owner Capital', age: 9 },
  ] as const;
  for (const { status, narration, amount, debitCode, debitName, creditCode, creditName, age } of vouchers) {
    const voucherNo = `DEMO-JV-${status}`;
    await tx.journalVoucher.upsert({
      where: { voucherNo },
      update: {},
      create: {
        voucherNo, date: daysAgo(age), narration, status, branchId: mainBranch,
        lines: { create: [
          { accountCode: debitCode, accountName: debitName, debit: amount },
          { accountCode: creditCode, accountName: creditName, credit: amount },
        ] },
      },
    });
  }

  await tx.barcodeStickerSetting.createMany({
    data: [
      { name: 'Demo 38 × 25 mm Roll', description: 'Sample roll label for POS stock' },
      { name: 'Demo Sheet Labels', description: 'Sample price-free sheet labels', continuousFeed: false, showPrice: false, stickersPerSheet: 6, paperWidthIn: 8.27, paperHeightIn: 11.69 },
    ],
    skipDuplicates: true,
  });
}

async function main() {
  const database = new URL(process.env.DATABASE_URL ?? '');
  if (!['localhost', '127.0.0.1', '[::1]'].includes(database.hostname)) {
    throw new Error('The demo seeder requires a local DATABASE_URL.');
  }

  const passwordHash = await bcrypt.hash('demo-shaa-123', 12);
  const prisma = new PrismaClient();
  try {
    await prisma.$transaction(async (tx) => {
      await tx.branch.findUniqueOrThrow({ where: { id: mainBranch } });
      await seedCatalog(tx, passwordHash);
      await seedTrade(tx);
      await seedInventoryHistory(tx);
      await seedAccountingAndSettings(tx);
    }, { timeout: 30000 });
  } finally {
    await prisma.$disconnect();
  }
  console.log('Shaa demo data is ready. Existing records were preserved.');
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
