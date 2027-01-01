// src/routes/purchase.routes.ts
import { Router } from 'express';
import {
  createPurchase,
  listPurchases,
  getPurchase,
  updatePurchase,
  deletePurchase,
} from '../controllers/purchase.controller';
import { authMiddleware, requirePermission } from '../middlewares/auth.middleware';

const router = Router();

router.use(authMiddleware, requirePermission('manage_purchases'));

router.post  ('/',    createPurchase);
router.get   ('/',    listPurchases);
router.get   ('/:id', getPurchase);
router.patch ('/:id', updatePurchase);
router.delete('/:id', deletePurchase);

export default router;