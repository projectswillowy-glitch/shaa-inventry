// src/services/expense.service.ts
import { PrismaClient, Prisma } from '@prisma/client';

const prisma = new PrismaClient();

const EXPENSE_SELECT = {
  id:          true,
  title:       true,
  amount:      true,
  expenseDate: true,
  description: true,
  categoryId:  true,
  branchId:    true,
  createdAt:   true,
  updatedAt:   true,
  category: { select: { id: true, name: true } },
  branch:   { select: { id: true, name: true } },
} satisfies Prisma.ExpenseSelect;

const CATEGORY_SELECT = {
  id:          true,
  name:        true,
  description: true,
  createdAt:   true,
  updatedAt:   true,
} satisfies Prisma.ExpenseCategorySelect;

// ── Types ──────────────────────────────────────────────────────────────────────

export interface CreateExpenseData {
  title:       string;
  amount:      number;
  expenseDate: string | Date;
  description?: string | null;
  categoryId:  string;
  branchId:    string;
}

export interface UpdateExpenseData extends Partial<CreateExpenseData> {}

export interface ListExpensesParams {
  page?:     number;
  limit?:    number;
  from?:     string;
  to?:       string;
  branchId?: string;
  categoryId?: string;
}

export interface CreateExpenseCategoryData {
  name:        string;
  description?: string | null;
}

// ── Expense CRUD ───────────────────────────────────────────────────────────────

export async function createExpenseService(data: CreateExpenseData) {
  const [category, branch] = await Promise.all([
    prisma.expenseCategory.findUnique({ where: { id: data.categoryId }, select: { id: true } }),
    prisma.branch.findUnique         ({ where: { id: data.branchId   }, select: { id: true } }),
  ]);
  if (!category) throw new Error('Expense category not found');
  if (!branch)   throw new Error('Branch not found');

  return prisma.expense.create({
    data: {
      title:       data.title,
      amount:      new Prisma.Decimal(data.amount),
      expenseDate: new Date(data.expenseDate),
      description: data.description ?? null,
      categoryId:  data.categoryId,
      branchId:    data.branchId,
    },
    select: EXPENSE_SELECT,
  });
}

export async function listExpensesService(params: ListExpensesParams) {
  const page  = params.page  ?? 1;
  const limit = params.limit ?? 10;
  const skip  = (page - 1) * limit;

  const where: Prisma.ExpenseWhereInput = {};
  if (params.branchId)   where.branchId   = params.branchId;
  if (params.categoryId) where.categoryId = params.categoryId;
  if (params.from || params.to) {
    where.expenseDate = {
      ...(params.from ? { gte: new Date(params.from) } : {}),
      ...(params.to   ? { lte: new Date(params.to)   } : {}),
    };
  }

  const [expenses, totalCount, aggregate] = await Promise.all([
    prisma.expense.findMany({
      where,
      skip,
      take:    limit,
      orderBy: { expenseDate: 'desc' },
      select:  EXPENSE_SELECT,
    }),
    prisma.expense.count({ where }),
    prisma.expense.aggregate({ where, _sum: { amount: true } }),
  ]);

  return {
    expenses,
    metadata: {
      totalCount,
      totalPages:  Math.ceil(totalCount / limit),
      currentPage: page,
      hasNextPage: page < Math.ceil(totalCount / limit),
      hasPrevPage: page > 1,
    },
    totals: {
      amount: Number(aggregate._sum.amount ?? 0),
    },
  };
}

export async function getExpenseService(id: string) {
  const expense = await prisma.expense.findUnique({ where: { id }, select: EXPENSE_SELECT });
  if (!expense) throw new Error('Expense not found');
  return expense;
}

export async function updateExpenseService(id: string, data: UpdateExpenseData) {
  const existing = await prisma.expense.findUnique({ where: { id }, select: { id: true } });
  if (!existing) throw new Error('Expense not found');

  if (data.categoryId) {
    const cat = await prisma.expenseCategory.findUnique({ where: { id: data.categoryId }, select: { id: true } });
    if (!cat) throw new Error('Expense category not found');
  }

  return prisma.expense.update({
    where: { id },
    data: {
      ...(data.title       !== undefined && { title:       data.title }),
      ...(data.amount      !== undefined && { amount:      new Prisma.Decimal(data.amount) }),
      ...(data.expenseDate !== undefined && { expenseDate: new Date(data.expenseDate) }),
      ...(data.description !== undefined && { description: data.description ?? null }),
      ...(data.categoryId  !== undefined && { categoryId:  data.categoryId }),
      ...(data.branchId    !== undefined && { branchId:    data.branchId }),
    },
    select: EXPENSE_SELECT,
  });
}

export async function deleteExpenseService(id: string) {
  const existing = await prisma.expense.findUnique({ where: { id }, select: { id: true } });
  if (!existing) throw new Error('Expense not found');
  return prisma.expense.delete({ where: { id }, select: EXPENSE_SELECT });
}

// ── Expense Category CRUD ──────────────────────────────────────────────────────

export async function createExpenseCategoryService(data: CreateExpenseCategoryData) {
  const exists = await prisma.expenseCategory.findUnique({ where: { name: data.name }, select: { id: true } });
  if (exists) throw new Error(`Category "${data.name}" already exists`);

  return prisma.expenseCategory.create({
    data: { name: data.name, description: data.description ?? null },
    select: CATEGORY_SELECT,
  });
}

export async function listExpenseCategoriesService() {
  return prisma.expenseCategory.findMany({
    orderBy: { name: 'asc' },
    select:  CATEGORY_SELECT,
  });
}

export async function updateExpenseCategoryService(id: string, data: Partial<CreateExpenseCategoryData>) {
  const existing = await prisma.expenseCategory.findUnique({ where: { id }, select: { id: true } });
  if (!existing) throw new Error('Category not found');

  if (data.name) {
    const conflict = await prisma.expenseCategory.findFirst({
      where: { name: data.name, id: { not: id } },
      select: { id: true },
    });
    if (conflict) throw new Error(`Category "${data.name}" already exists`);
  }

  return prisma.expenseCategory.update({
    where: { id },
    data: {
      ...(data.name        !== undefined && { name:        data.name }),
      ...(data.description !== undefined && { description: data.description ?? null }),
    },
    select: CATEGORY_SELECT,
  });
}

export async function deleteExpenseCategoryService(id: string) {
  const existing = await prisma.expenseCategory.findUnique({
    where:  { id },
    select: { id: true, _count: { select: { expenses: true } } },
  });
  if (!existing) throw new Error('Category not found');
  if (existing._count.expenses > 0) {
    throw new Error(`Cannot delete — ${existing._count.expenses} expense(s) are linked to this category`);
  }
  return prisma.expenseCategory.delete({ where: { id }, select: CATEGORY_SELECT });
}