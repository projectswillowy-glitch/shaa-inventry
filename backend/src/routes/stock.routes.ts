import { Router } from 'express';
import {
  listStock,
  getProductStock,
  adjustProductStock,
  adjustVariantStock,
  bulkAdjustVariantStock,
} from '../controllers/stock.controller';
import { authMiddleware, requirePermission } from '../middlewares/auth.middleware';

const router = Router();

router.use(authMiddleware, requirePermission('manage_products'));
// src/routes/stock.routes.ts — corrected order
router.get ('/',                           listStock);
router.patch('/product/:productId/bulk',   bulkAdjustVariantStock);  // ← before /:productId
router.patch('/product/:productId',        adjustProductStock);       // ← before /:productId
router.patch('/variant/:variantId',        adjustVariantStock);
router.get  ('/:productId',               getProductStock);          // ← last
export default router;