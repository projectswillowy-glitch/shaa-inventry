// src/routes/purchase-return.routes.ts
import { Router } from 'express';
import {
  createPurchaseReturn,
  listPurchaseReturns,
  getPurchaseReturn,
  updatePurchaseReturn,
  deletePurchaseReturn,
} from '../controllers/purchase-return.controller';
import { authMiddleware, requirePermission } from '../middlewares/auth.middleware';

const router = Router();

router.use(authMiddleware, requirePermission('manage_purchases'));

router.post  ('/',    createPurchaseReturn);
router.get   ('/',    listPurchaseReturns);
router.get   ('/:id', getPurchaseReturn);
router.patch ('/:id', updatePurchaseReturn);
router.delete('/:id', deletePurchaseReturn);

export default router;