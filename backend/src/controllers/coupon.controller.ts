// src/controllers/coupon.controller.ts
import { Request, Response } from 'express';
import {
  createCouponService,
  listCouponsService,
  getCouponService,
  validateCouponService,
  redeemCouponService,
  updateCouponService,
  disableCouponService,
  deleteCouponService,
} from '../services/coupon.service';
import { CouponStatus, CouponType } from '@prisma/client';

export async function createCoupon(req: Request, res: Response) {
  try {
    const { code, description, type, value, minCartValue, startDate, endDate, branchId } = req.body;

    if (!code)      { res.status(400).json({ success: false, message: 'code is required' });      return; }
    if (!type)      { res.status(400).json({ success: false, message: 'type is required' });      return; }
    if (!branchId)  { res.status(400).json({ success: false, message: 'branchId is required' }); return; }
    if (!startDate) { res.status(400).json({ success: false, message: 'startDate is required' }); return; }
    if (!endDate)   { res.status(400).json({ success: false, message: 'endDate is required' });   return; }
    if (value === undefined || value === null) {
      res.status(400).json({ success: false, message: 'value is required' }); return;
    }
    if (!Object.values(CouponType).includes(type)) {
      res.status(400).json({ success: false, message: `type must be one of: ${Object.values(CouponType).join(', ')}` });
      return;
    }

    const coupon = await createCouponService({ code, description, type, value, minCartValue, startDate, endDate, branchId });
    res.status(201).json({ success: true, data: coupon });
  } catch (err: any) {
    console.error('[createCoupon]', err);
    const status = err.message.includes('not found') ? 404 : 400;
    res.status(status).json({ success: false, message: err.message });
  }
}

export async function listCoupons(req: Request, res: Response) {
  try {
    const page     = parseInt(req.query.page  as string) || 1;
    const limit    = parseInt(req.query.limit as string) || 10;
    const branchId = req.query.branchId as string | undefined;
    const search   = req.query.search   as string | undefined;
    const status   = req.query.status   as CouponStatus | undefined;

    if (status && !Object.values(CouponStatus).includes(status)) {
      res.status(400).json({ success: false, message: `status must be one of: ${Object.values(CouponStatus).join(', ')}` });
      return;
    }

    const result = await listCouponsService({ page, limit, branchId, status, search });
    res.json({ success: true, ...result });
  } catch (err: any) {
    console.error('[listCoupons]', err);
    res.status(500).json({ success: false, message: err.message });
  }
}

export async function getCoupon(req: Request, res: Response) {
  try {
    const coupon = await getCouponService(String(req.params.id));
    res.json({ success: true, data: coupon });
  } catch (err: any) {
    const status = err.message === 'Coupon not found' ? 404 : 500;
    res.status(status).json({ success: false, message: err.message });
  }
}

export async function updateCoupon(req: Request, res: Response) {
  try {
    const { description, value, minCartValue, startDate, endDate, status } = req.body;

    if (status && !Object.values(CouponStatus).includes(status)) {
      res.status(400).json({ success: false, message: `status must be one of: ${Object.values(CouponStatus).join(', ')}` });
      return;
    }

    const coupon = await updateCouponService(String(req.params.id), {
      description, value, minCartValue, startDate, endDate, status,
    });
    res.json({ success: true, data: coupon });
  } catch (err: any) {
    console.error('[updateCoupon]', err);
    const status = err.message.includes('not found') ? 404 : 400;
    res.status(status).json({ success: false, message: err.message });
  }
}

export async function validateCoupon(req: Request, res: Response) {
  try {
    const { code, cartTotal, branchId } = req.body;

    if (!code)                          { res.status(400).json({ success: false, message: 'code is required' });      return; }
    if (cartTotal === undefined || cartTotal === null) {
      res.status(400).json({ success: false, message: 'cartTotal is required' }); return;
    }
    if (!branchId)                      { res.status(400).json({ success: false, message: 'branchId is required' }); return; }
    if (typeof cartTotal !== 'number' || cartTotal < 0) {
      res.status(400).json({ success: false, message: 'cartTotal must be a non-negative number' }); return;
    }

    const result = await validateCouponService({ code, cartTotal, branchId });
    res.json({ success: true, data: result });
  } catch (err: any) {
    console.error('[validateCoupon]', err);
    const status = err.message.includes('not found') ? 404 : 400;
    res.status(status).json({ success: false, message: err.message });
  }
}

export async function redeemCoupon(req: Request, res: Response) {
  try {
    const { saleId } = req.body;
    if (!saleId) { res.status(400).json({ success: false, message: 'saleId is required' }); return; }

    const redemption = await redeemCouponService(String(req.params.id), saleId);
    res.status(201).json({ success: true, data: redemption });
  } catch (err: any) {
    console.error('[redeemCoupon]', err);
    const status = err.message.includes('not found') ? 404 : 400;
    res.status(status).json({ success: false, message: err.message });
  }
}

export async function disableCoupon(req: Request, res: Response) {
  try {
    const coupon = await disableCouponService(String(req.params.id));
    res.json({ success: true, data: coupon });
  } catch (err: any) {
    console.error('[disableCoupon]', err);
    const status = err.message.includes('not found') ? 404 : 400;
    res.status(status).json({ success: false, message: err.message });
  }
}

export async function deleteCoupon(req: Request, res: Response) {
  try {
    const coupon = await deleteCouponService(String(req.params.id));
    res.json({ success: true, data: coupon });
  } catch (err: any) {
    console.error('[deleteCoupon]', err);
    const status = err.message.includes('not found') ? 404 : 400;
    res.status(status).json({ success: false, message: err.message });
  }
}