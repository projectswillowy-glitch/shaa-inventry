// src/services/coupon.service.ts
import { PrismaClient, Prisma, CouponType, CouponStatus } from '@prisma/client';

const prisma = new PrismaClient();

const COUPON_SELECT = {
  id:           true,
  code:         true,
  description:  true,
  type:         true,
  value:        true,
  minCartValue: true,
  startDate:    true,
  endDate:      true,
  status:       true,
  branchId:     true,
  createdAt:    true,
  updatedAt:    true,
  branch: { select: { id: true, name: true } },
  redemptions: {
    select: {
      id:         true,
      saleId:     true,
      redeemedAt: true,
    },
  },
} satisfies Prisma.CouponSelect;

// ── Types ──────────────────────────────────────────────────────────────────────

export interface CreateCouponData {
  code:         string;
  description?: string;
  type:         CouponType;
  value:        number;
  minCartValue?: number;
  startDate:    string | Date;
  endDate:      string | Date;
  branchId:     string;
}

export interface UpdateCouponData {
  description?:  string;
  value?:        number;
  minCartValue?: number;
  startDate?:    string | Date;
  endDate?:      string | Date;
  status?:       CouponStatus;
}

export interface ListCouponParams {
  page?:     number;
  limit?:    number;
  branchId?: string;
  status?:   CouponStatus;
  search?:   string;
}

export interface ValidateCouponData {
  code:      string;
  cartTotal: number;
  branchId:  string;
}

// ── Helpers ────────────────────────────────────────────────────────────────────

function deriveStatus(startDate: Date, endDate: Date, manualStatus: CouponStatus): CouponStatus {
  if (manualStatus === CouponStatus.DISABLED) return CouponStatus.DISABLED;
  const now = new Date();
  if (now > endDate)   return CouponStatus.EXPIRED;
  if (now < startDate) return CouponStatus.ACTIVE; // not yet started — still store as ACTIVE
  return CouponStatus.ACTIVE;
}

function validateCouponInput(data: CreateCouponData | UpdateCouponData) {
  if ('value' in data && data.value !== undefined) {
    if (data.value <= 0) throw new Error('Discount value must be greater than zero');
  }

  if ('type' in data && data.type === CouponType.PERCENTAGE) {
    if ((data as CreateCouponData).value > 100) {
      throw new Error('Percentage discount cannot exceed 100%');
    }
  }

  if ('startDate' in data && 'endDate' in data && data.startDate && data.endDate) {
    if (new Date(data.endDate) <= new Date(data.startDate)) {
      throw new Error('End date must be after start date');
    }
  }
}

// ── Create ─────────────────────────────────────────────────────────────────────

export async function createCouponService(data: CreateCouponData) {
  validateCouponInput(data);

  const branch = await prisma.branch.findUnique({
    where:  { id: data.branchId },
    select: { id: true },
  });
  if (!branch) throw new Error('Branch not found');

  const normalizedCode = data.code.toUpperCase().replace(/\s+/g, '');

  const existing = await prisma.coupon.findUnique({ where: { code: normalizedCode } });
  if (existing) throw new Error(`Coupon code "${normalizedCode}" already exists`);

  const startDate = new Date(data.startDate);
  const endDate   = new Date(data.endDate);
  const status    = deriveStatus(startDate, endDate, CouponStatus.ACTIVE);

  return prisma.coupon.create({
    data: {
      code:         normalizedCode,
      description:  data.description?.trim() ?? null,
      type:         data.type,
      value:        new Prisma.Decimal(data.value),
      minCartValue: new Prisma.Decimal(data.minCartValue ?? 0),
      startDate,
      endDate,
      status,
      branchId:     data.branchId,
    },
    select: COUPON_SELECT,
  });
}

// ── List ───────────────────────────────────────────────────────────────────────

export async function listCouponsService(params: ListCouponParams) {
  const page  = params.page  ?? 1;
  const limit = params.limit ?? 10;
  const skip  = (page - 1) * limit;

  // Auto-expire coupons whose endDate has passed
  await prisma.coupon.updateMany({
    where: { endDate: { lt: new Date() }, status: CouponStatus.ACTIVE },
    data:  { status: CouponStatus.EXPIRED },
  });

  const where: Prisma.CouponWhereInput = {};
  if (params.branchId) where.branchId = params.branchId;
  if (params.status)   where.status   = params.status;
  if (params.search) {
    where.OR = [
      { code:        { contains: params.search, mode: 'insensitive' } },
      { description: { contains: params.search, mode: 'insensitive' } },
    ];
  }

  const [coupons, totalCount] = await Promise.all([
    prisma.coupon.findMany({
      where,
      skip,
      take:    limit,
      orderBy: { createdAt: 'desc' },
      select:  COUPON_SELECT,
    }),
    prisma.coupon.count({ where }),
  ]);

  return {
    coupons,
    metadata: {
      totalCount,
      totalPages:  Math.ceil(totalCount / limit),
      currentPage: page,
      hasNextPage: page < Math.ceil(totalCount / limit),
      hasPrevPage: page > 1,
    },
  };
}

// ── Get Single ─────────────────────────────────────────────────────────────────

export async function getCouponService(id: string) {
  const coupon = await prisma.coupon.findUnique({
    where:  { id },
    select: COUPON_SELECT,
  });
  if (!coupon) throw new Error('Coupon not found');
  return coupon;
}

// ── Validate (check if a code is usable at checkout) ──────────────────────────

export async function validateCouponService(data: ValidateCouponData) {
  const code = data.code.toUpperCase().replace(/\s+/g, '');

  const coupon = await prisma.coupon.findUnique({
    where:  { code },
    select: {
      id:           true,
      code:         true,
      type:         true,
      value:        true,
      minCartValue: true,
      startDate:    true,
      endDate:      true,
      status:       true,
      branchId:     true,
    },
  });

  if (!coupon)                              throw new Error('Coupon code not found');
  if (coupon.branchId !== data.branchId)   throw new Error('Coupon is not valid for this branch');
  if (coupon.status !== CouponStatus.ACTIVE) throw new Error(`Coupon is ${coupon.status.toLowerCase()}`);

  const now = new Date();
  if (now < coupon.startDate) throw new Error('Coupon is not yet active');
  if (now > coupon.endDate)   throw new Error('Coupon has expired');

  const minCart = Number(coupon.minCartValue);
  if (data.cartTotal < minCart) {
    throw new Error(
      `Minimum cart value of ₹${minCart.toFixed(2)} required to use this coupon`
    );
  }

  // Calculate discount
  const discountAmount =
    coupon.type === CouponType.PERCENTAGE
      ? (data.cartTotal * Number(coupon.value)) / 100
      : Math.min(Number(coupon.value), data.cartTotal); // fixed cannot exceed cart total

  return {
    valid:          true,
    couponId:       coupon.id,
    code:           coupon.code,
    type:           coupon.type,
    value:          Number(coupon.value),
    discountAmount: parseFloat(discountAmount.toFixed(2)),
    finalTotal:     parseFloat((data.cartTotal - discountAmount).toFixed(2)),
  };
}

// ── Redeem (called during sale creation) ──────────────────────────────────────

export async function redeemCouponService(couponId: string, saleId: string) {
  const coupon = await prisma.coupon.findUnique({
    where:  { id: couponId },
    select: { id: true, status: true, endDate: true },
  });
  if (!coupon)                                throw new Error('Coupon not found');
  if (coupon.status !== CouponStatus.ACTIVE)  throw new Error('Coupon is no longer active');
  if (new Date() > coupon.endDate)            throw new Error('Coupon has expired');

  return prisma.couponRedemption.create({
    data: { couponId, saleId },
    select: { id: true, couponId: true, saleId: true, redeemedAt: true },
  });
}

// ── Update ─────────────────────────────────────────────────────────────────────

export async function updateCouponService(id: string, data: UpdateCouponData) {
  const existing = await prisma.coupon.findUnique({
    where:  { id },
    select: { id: true, status: true, type: true, startDate: true, endDate: true, value: true },
  });
  if (!existing) throw new Error('Coupon not found');
  if (existing.status === CouponStatus.EXPIRED) throw new Error('Expired coupons cannot be edited');

  // Merge with existing for cross-field validation
  const merged = {
    ...data,
    type:  existing.type,
    value: data.value ?? Number(existing.value),
  };
  validateCouponInput(merged as CreateCouponData);

  const startDate = data.startDate ? new Date(data.startDate) : existing.startDate;
  const endDate   = data.endDate   ? new Date(data.endDate)   : existing.endDate;
  const status    = deriveStatus(startDate, endDate, data.status ?? existing.status);

  return prisma.coupon.update({
    where: { id },
    data: {
      ...(data.description  !== undefined && { description:  data.description?.trim() ?? null }),
      ...(data.value        !== undefined && { value:        new Prisma.Decimal(data.value) }),
      ...(data.minCartValue !== undefined && { minCartValue: new Prisma.Decimal(data.minCartValue) }),
      ...(data.startDate    !== undefined && { startDate }),
      ...(data.endDate      !== undefined && { endDate }),
      status,
    },
    select: COUPON_SELECT,
  });
}

// ── Disable (soft deactivate without deleting) ────────────────────────────────

export async function disableCouponService(id: string) {
  const existing = await prisma.coupon.findUnique({
    where:  { id },
    select: { id: true, status: true },
  });
  if (!existing)                                 throw new Error('Coupon not found');
  if (existing.status === CouponStatus.DISABLED) throw new Error('Coupon is already disabled');
  if (existing.status === CouponStatus.EXPIRED)  throw new Error('Cannot disable an expired coupon');

  return prisma.coupon.update({
    where:  { id },
    data:   { status: CouponStatus.DISABLED },
    select: COUPON_SELECT,
  });
}

// ── Delete (only coupons with zero redemptions) ────────────────────────────────

export async function deleteCouponService(id: string) {
  const existing = await prisma.coupon.findUnique({
    where:  { id },
    select: { id: true, _count: { select: { redemptions: true } } },
  });
  if (!existing) throw new Error('Coupon not found');

  if (existing._count.redemptions > 0) {
    throw new Error(
      'Cannot delete a coupon that has been redeemed. Disable it instead.'
    );
  }

  return prisma.coupon.delete({ where: { id }, select: COUPON_SELECT });
}