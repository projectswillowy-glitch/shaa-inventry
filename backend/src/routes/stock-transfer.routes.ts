// src/routes/stock-transfer.routes.ts
import { Router } from 'express';
import {
  createStockTransfer,
  listStockTransfers,
  getStockTransfer,
  cancelStockTransfer,
} from '../controllers/stock-transfer.controller';
import { authMiddleware, requirePermission } from '../middlewares/auth.middleware';

const router = Router();

router.use(authMiddleware, requirePermission('manage_stock'));

router.post  ('/',              createStockTransfer);   // POST   /stock-transfers
router.get   ('/',              listStockTransfers);    // GET    /stock-transfers
router.get   ('/:id',           getStockTransfer);     // GET    /stock-transfers/:id
router.patch ('/:id/cancel',    cancelStockTransfer);  // PATCH  /stock-transfers/:id/cancel

export default router;