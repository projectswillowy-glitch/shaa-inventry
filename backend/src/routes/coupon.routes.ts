// src/routes/coupon.routes.ts
import { Router } from 'express';
import {
  createCoupon,
  listCoupons,
  getCoupon,
  updateCoupon,
  validateCoupon,
  redeemCoupon,
  disableCoupon,
  deleteCoupon,
} from '../controllers/coupon.controller';
import { authMiddleware, requirePermission } from '../middlewares/auth.middleware';

const router = Router();
router.use(authMiddleware);

// ── Read routes (any authenticated user — cashiers need validate at checkout) ──
router.get  ('/',              requirePermission('view_coupons'),    listCoupons);
router.get  ('/:id',           requirePermission('view_coupons'),    getCoupon);

// ── Checkout routes (cashier-level) ───────────────────────────────────────────
router.post ('/validate',      requirePermission('use_coupons'),     validateCoupon);  // POST /coupons/validate
router.post ('/:id/redeem',    requirePermission('use_coupons'),     redeemCoupon);    // POST /coupons/:id/redeem

// ── Management routes (manager/admin-level) ───────────────────────────────────
router.post ('/',              requirePermission('manage_coupons'),  createCoupon);
router.patch('/:id',           requirePermission('manage_coupons'),  updateCoupon);
router.post ('/:id/disable',   requirePermission('manage_coupons'),  disableCoupon);   // soft deactivate
router.delete('/:id',          requirePermission('manage_coupons'),  deleteCoupon);    // hard delete (zero redemptions only)

export default router;