// src/services/customer.service.ts
import { PrismaClient, Prisma } from '@prisma/client';

const prisma = new PrismaClient();

const CUSTOMER_SELECT = {
  id:        true,
  name:      true,
  email:     true,
  phone:     true,
  branchId:  true,
  createdAt: true,
  updatedAt: true,
  branch: { select: { id: true, name: true } },
} satisfies Prisma.CustomerSelect;

export interface CreateCustomerData {
  name:     string;
  email?:   string | null;
  phone?:   string | null;
  branchId: string;
}

export interface UpdateCustomerData extends Partial<CreateCustomerData> {}

export interface ListCustomersParams {
  page?:     number;
  limit?:    number;
  search?:   string;
  branchId?: string;
}

// ── Create ─────────────────────────────────────────────────────────────────────

export async function createCustomerService(data: CreateCustomerData) {
  const nameExists = await prisma.customer.findFirst({
    where: { name: { equals: data.name, mode: 'insensitive' } },
  });
  if (nameExists) throw new Error('A customer with this name already exists');

  if (data.email) {
    const dup = await prisma.customer.findFirst({
      where: { email: { equals: data.email, mode: 'insensitive' } },
    });
    if (dup) throw new Error('A customer with this email already exists');
  }

  if (data.phone) {
    const dup = await prisma.customer.findFirst({ where: { phone: data.phone } });
    if (dup) throw new Error('A customer with this phone number already exists');
  }

  return prisma.customer.create({
    data: {
      name:     data.name,
      email:    data.email ?? null,
      phone:    data.phone ?? null,
      branchId: data.branchId,
    },
    select: CUSTOMER_SELECT,
  });
}

// ── List ───────────────────────────────────────────────────────────────────────

export async function listCustomersService(params: ListCustomersParams) {
  const page  = params.page  ?? 1;
  const limit = params.limit ?? 50;
  const skip  = (page - 1) * limit;

  const where: Prisma.CustomerWhereInput = {};
  if (params.branchId) where.branchId = params.branchId;
  if (params.search) {
    where.OR = [
      { name:  { contains: params.search, mode: 'insensitive' } },
      { email: { contains: params.search, mode: 'insensitive' } },
      { phone: { contains: params.search } },
    ];
  }

  const [customers, totalCount] = await Promise.all([
    prisma.customer.findMany({
      where, skip, take: limit, orderBy: { name: 'asc' }, select: CUSTOMER_SELECT,
    }),
    prisma.customer.count({ where }),
  ]);

  return {
    customers,
    metadata: {
      totalCount,
      totalPages:  Math.ceil(totalCount / limit),
      currentPage: page,
      hasNextPage: page < Math.ceil(totalCount / limit),
      hasPrevPage: page > 1,
    },
  };
}

// ── Dropdown ───────────────────────────────────────────────────────────────────

export async function getCustomerDropdownService(branchId?: string) {
  return prisma.customer.findMany({
    where:   branchId ? { branchId } : undefined,
    select:  { id: true, name: true, phone: true },
    orderBy: { name: 'asc' },
    take:    500,
  });
}

// ── Get single with purchase history ──────────────────────────────────────────

export async function getCustomerService(id: string) {
  const customer = await prisma.customer.findUnique({ where: { id }, select: CUSTOMER_SELECT });
  if (!customer) throw new Error('Customer not found');

  const [sales, returns] = await Promise.all([
    prisma.sale.findMany({
      where:   { customerId: id },
      orderBy: { salesDate: 'desc' },
      select: {
        id: true, invoiceNo: true, salesDate: true,
        grandTotal: true, paymentDue: true, paymentStatus: true,
        branch:   { select: { id: true, name: true } },
        items: {
          select: {
            id: true, quantity: true, unitPrice: true,
            discount: true, total: true, purchasePrice: true,
            product: { select: { id: true, productName: true, sku: true } },
          },
        },
        payments: { select: { paymentMethod: true, amount: true } },
      },
    }),
    prisma.salesReturn.findMany({
      where:   { customerId: id },
      orderBy: { returnDate: 'desc' },
      select: {
        id: true, returnNo: true, returnDate: true, grandTotal: true,
        branch: { select: { id: true, name: true } },
        items: {
          select: {
            id: true, quantity: true, unitPrice: true, total: true,
            product: { select: { id: true, productName: true, sku: true } },
          },
        },
      },
    }),
  ]);

  const totalSpent    = sales.reduce((s, sale) => s + Number(sale.grandTotal), 0);
  const totalReturned = returns.reduce((s, r)  => s + Number(r.grandTotal),   0);
  const loyaltyPoints = Math.floor((totalSpent - totalReturned) / 100);
  const loyaltyTier   =
    loyaltyPoints >= 1000 ? 'Platinum' :
    loyaltyPoints >= 500  ? 'Gold'     :
    loyaltyPoints >= 200  ? 'Silver'   : 'Bronze';

  return {
    customer,
    sales: sales.map((s) => ({
      ...s,
      salesdate:  s.salesDate,
      grandTotal: Number(s.grandTotal),
      paymentDue: Number(s.paymentDue),
      items: s.items.map((i) => ({
        ...i,
        unitPrice:     Number(i.unitPrice),
        discount:      Number(i.discount),
        total:         Number(i.total),
        purchasePrice: Number(i.purchasePrice),
        product: i.product ? { ...i.product, product_name: i.product.productName } : null,
      })),
      payments: s.payments.map((p) => ({ ...p, amount: Number(p.amount) })),
    })),
    returns: returns.map((r) => ({
      ...r,
      grandTotal: Number(r.grandTotal),
      items: r.items.map((i) => ({
        ...i,
        unitPrice: Number(i.unitPrice),
        total:     Number(i.total),
        product: i.product ? { ...i.product, product_name: i.product.productName } : null,
      })),
    })),
    loyaltyPoints,
    loyaltyTier,
    totalSpent,
    totalReturned,
  };
}

// ── Update ─────────────────────────────────────────────────────────────────────

export async function updateCustomerService(id: string, data: UpdateCustomerData) {
  const existing = await prisma.customer.findUnique({ where: { id } });
  if (!existing) throw new Error('Customer not found');

  if (data.email && data.email !== existing.email) {
    const dup = await prisma.customer.findFirst({
      where: { email: { equals: data.email, mode: 'insensitive' }, NOT: { id } },
    });
    if (dup) throw new Error('A customer with this email already exists');
  }

  if (data.phone && data.phone !== existing.phone) {
    const dup = await prisma.customer.findFirst({ where: { phone: data.phone, NOT: { id } } });
    if (dup) throw new Error('A customer with this phone number already exists');
  }

  if (data.name && data.name !== existing.name) {
    const dup = await prisma.customer.findFirst({
      where: { name: { equals: data.name, mode: 'insensitive' }, NOT: { id } },
    });
    if (dup) throw new Error('A customer with this name already exists');
  }

  return prisma.customer.update({
    where: { id },
    data: {
      ...(data.name     !== undefined && { name:     data.name }),
      ...(data.email    !== undefined && { email:    data.email  ?? null }),
      ...(data.phone    !== undefined && { phone:    data.phone  ?? null }),
      ...(data.branchId !== undefined && { branchId: data.branchId }),
    },
    select: CUSTOMER_SELECT,
  });
}

// ── Delete ─────────────────────────────────────────────────────────────────────

export async function deleteCustomerService(id: string) {
  const customer = await prisma.customer.findUnique({ where: { id } });
  if (!customer) throw new Error('Customer not found');

  const salesCount = await prisma.sale.count({ where: { customerId: id } });
  if (salesCount > 0) {
    throw new Error(`Cannot delete: ${salesCount} sale(s) are linked to this customer.`);
  }

  return prisma.customer.delete({ where: { id }, select: CUSTOMER_SELECT });
}