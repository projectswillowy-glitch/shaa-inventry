import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const BRANCH_SELECT = {
  id:        true,
  name:      true,
  phone:     true,
  email:     true,
  address:   true,
  createdAt: true,
  updatedAt: true,
  _count: {
    select: {
      users:     true,
      products:  true,
      sales:     true,
      purchases: true,
    },
  },
};

// ── List all branches ─────────────────────────────────────────────────────────

export async function listBranchesService() {
  return prisma.branch.findMany({
    orderBy: { createdAt: 'asc' },
    select:  BRANCH_SELECT,
  });
}

// ── Get single branch ─────────────────────────────────────────────────────────

export async function getBranchService(id: string) {
  const branch = await prisma.branch.findUnique({ where: { id }, select: BRANCH_SELECT });
  if (!branch) throw new Error('Branch not found');
  return branch;
}

// ── Create branch ─────────────────────────────────────────────────────────────

export async function createBranchService(data: {
  name:     string;
  phone?:   string;
  email?:   string;
  address?: string;
}) {
  const existing = await prisma.branch.findFirst({
    where: { name: { equals: data.name, mode: 'insensitive' } },
  });
  if (existing) throw new Error('A branch with this name already exists');

  return prisma.branch.create({
    data: {
      name:    data.name,
      phone:   data.phone,
      email:   data.email,
      address: data.address,
    },
    select: BRANCH_SELECT,
  });
}

// ── Update branch ─────────────────────────────────────────────────────────────

export async function updateBranchService(
  id:   string,
  data: Partial<{
    name:    string;
    phone:   string;
    email:   string;
    address: string;
  }>
) {
  const existing = await prisma.branch.findUnique({ where: { id } });
  if (!existing) throw new Error('Branch not found');

  if (data.name && data.name !== existing.name) {
    const duplicate = await prisma.branch.findFirst({
      where: { name: { equals: data.name, mode: 'insensitive' }, NOT: { id } },
    });
    if (duplicate) throw new Error('A branch with this name already exists');
  }

  return prisma.branch.update({
    where: { id },
    data,
    select: BRANCH_SELECT,
  });
}

// ── Delete branch ─────────────────────────────────────────────────────────────

export async function deleteBranchService(id: string) {
  const branch = await prisma.branch.findUnique({
    where:  { id },
    select: {
      id: true,
      name: true,
      _count: { select: { users: true, products: true, sales: true, purchases: true } },
    },
  });
  if (!branch) throw new Error('Branch not found');

  const total =
    branch._count.users +
    branch._count.products +
    branch._count.sales +
    branch._count.purchases;

  if (total > 0) {
    throw new Error(
      `Cannot delete: branch has ${branch._count.users} user(s), ` +
      `${branch._count.products} product(s), ${branch._count.sales} sale(s), ` +
      `${branch._count.purchases} purchase(s) linked to it.`
    );
  }

  await prisma.branch.delete({ where: { id } });
  return { id };
}

// ── Dropdown list ─────────────────────────────────────────────────────────────

export async function branchDropdownService() {
  return prisma.branch.findMany({
    orderBy: { name: 'asc' },
    select:  { id: true, name: true },
  });
}