import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const CATEGORY_SELECT = {
  id:          true,
  name:        true,
  description: true,
  createdAt:   true,
  updatedAt:   true,
  _count:      { select: { products: true } },
};

interface CreateCategoryData {
  name:         string;
  description?: string;
}

interface UpdateCategoryData {
  name?:        string;
  description?: string;
}

interface ListCategoriesParams {
  search?: string;
  skip?:   number;
  take?:   number;
}

// ── Create ─────────────────────────────────────────────────────────────────────

export async function createCategoryService(data: CreateCategoryData) {
  const exists = await prisma.productCategory.findUnique({
    where: { name: data.name },
  });
  if (exists) throw new Error('Category already exists');

  return prisma.productCategory.create({
    data,
    select: CATEGORY_SELECT,
  });
}

// ── List ───────────────────────────────────────────────────────────────────────

export async function listCategoriesService(params: ListCategoriesParams) {
  const where: any = {};

  if (params.search) {
    where.name = { contains: params.search, mode: 'insensitive' };
  }

  const [categories, total] = await Promise.all([
    prisma.productCategory.findMany({
      where,
      skip:    params.skip ?? 0,
      take:    params.take ?? 50,
      orderBy: { name: 'asc' },
      select:  CATEGORY_SELECT,
    }),
    prisma.productCategory.count({ where }),
  ]);

  return { categories, total };
}

// ── Get single ─────────────────────────────────────────────────────────────────

export async function getCategoryService(id: string) {
  const category = await prisma.productCategory.findUnique({
    where:  { id },
    select: CATEGORY_SELECT,
  });
  if (!category) throw new Error('Category not found');
  return category;
}

// ── Update ─────────────────────────────────────────────────────────────────────

export async function updateCategoryService(id: string, data: UpdateCategoryData) {
  // Check name uniqueness excluding current
  if (data.name) {
    const exists = await prisma.productCategory.findFirst({
      where: { name: data.name, NOT: { id } },
    });
    if (exists) throw new Error('Category already exists');
  }

  return prisma.productCategory.update({
    where:  { id },
    data,
    select: CATEGORY_SELECT,
  });
}

// ── Delete ─────────────────────────────────────────────────────────────────────

export async function deleteCategoryService(id: string) {
  const category = await prisma.productCategory.findUnique({ where: { id } });
  if (!category) throw new Error('Category not found');

  return prisma.productCategory.delete({
    where:  { id },
    select: CATEGORY_SELECT,
  });
}

// ── Dropdown ───────────────────────────────────────────────────────────────────

export async function getCategoryDropdownService() {
  return prisma.productCategory.findMany({
    select:  { id: true, name: true },
    orderBy: { name: 'asc' },
  });
}