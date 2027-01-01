// src/services/brand.service.ts
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const BRAND_SELECT = {
  id:          true,
  name:        true,
  description: true,
  createdAt:   true,
  updatedAt:   true,
  subBrands: {
    select: {
      id:          true,
      name:        true,
      description: true,
      createdAt:   true,
      updatedAt:   true,
    },
    orderBy: { name: 'asc' as const },
  },
};

const SUBBRAND_SELECT = {
  id:          true,
  name:        true,
  description: true,
  brandId:     true,
  createdAt:   true,
  updatedAt:   true,
  brand: {
    select: { id: true, name: true },
  },
};

// ── Brands ────────────────────────────────────────────────────────────────────

export async function createBrandService(data: {
  name:        string;
  description?: string;
}) {
  const exists = await prisma.brand.findUnique({ where: { name: data.name } });
  if (exists) throw new Error('Brand name already exists');

  return prisma.brand.create({
    data,
    select: BRAND_SELECT,
  });
}

export async function listBrandsService(params: {
  skip?: number;
  take?: number;
}) {
  const [brands, total] = await Promise.all([
    prisma.brand.findMany({
      skip:    params.skip ?? 0,
      take:    params.take ?? 50,
      orderBy: { createdAt: 'desc' },
      select:  BRAND_SELECT,
    }),
    prisma.brand.count(),
  ]);
  return { brands, total };
}

export async function getBrandService(id: string) {
  const brand = await prisma.brand.findUnique({ where: { id }, select: BRAND_SELECT });
  if (!brand) throw new Error('Brand not found');
  return brand;
}

export async function updateBrandService(
  id:   string,
  data: Partial<{ name: string; description: string }>
) {
  if (data.name) {
    const exists = await prisma.brand.findFirst({
      where: { name: data.name, NOT: { id } },
    });
    if (exists) throw new Error('Brand name already exists');
  }
  return prisma.brand.update({ where: { id }, data, select: BRAND_SELECT });
}

export async function deleteBrandService(id: string) {
  return prisma.brand.delete({ where: { id }, select: BRAND_SELECT });
}

// ── SubBrands ─────────────────────────────────────────────────────────────────

export async function createSubBrandService(data: {
  name:        string;
  brandId:     string;
  description?: string;
}) {
  const brand = await prisma.brand.findUnique({ where: { id: data.brandId } });
  if (!brand) throw new Error('Parent brand not found');

  const exists = await prisma.subBrand.findUnique({
    where: { brandId_name: { brandId: data.brandId, name: data.name } },
  });
  if (exists) throw new Error('Sub-brand name already exists under this brand');

  return prisma.subBrand.create({
    data,
    select: SUBBRAND_SELECT,
  });
}

export async function listSubBrandsService(params: {
  brandId?: string;
  skip?:    number;
  take?:    number;
}) {
  const where = params.brandId ? { brandId: params.brandId } : {};
  const [subBrands, total] = await Promise.all([
    prisma.subBrand.findMany({
      where,
      skip:    params.skip ?? 0,
      take:    params.take ?? 100,
      orderBy: { name: 'asc' },
      select:  SUBBRAND_SELECT,
    }),
    prisma.subBrand.count({ where }),
  ]);
  return { subBrands, total };
}

export async function getSubBrandService(id: string) {
  const sb = await prisma.subBrand.findUnique({ where: { id }, select: SUBBRAND_SELECT });
  if (!sb) throw new Error('Sub-brand not found');
  return sb;
}

export async function updateSubBrandService(
  id:   string,
  data: Partial<{ name: string; description: string; brandId: string }>
) {
  const current = await prisma.subBrand.findUnique({ where: { id } });
  if (!current) throw new Error('Sub-brand not found');

  if (data.name) {
    const brandId = data.brandId ?? current.brandId;
    const exists  = await prisma.subBrand.findUnique({
      where: { brandId_name: { brandId, name: data.name } },
    });
    if (exists && exists.id !== id) throw new Error('Sub-brand name already exists under this brand');
  }

  return prisma.subBrand.update({ where: { id }, data, select: SUBBRAND_SELECT });
}

export async function deleteSubBrandService(id: string) {
  return prisma.subBrand.delete({ where: { id }, select: SUBBRAND_SELECT });
}