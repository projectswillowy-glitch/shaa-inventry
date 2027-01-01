// src/routes/sales-return.routes.ts
import { Router } from 'express';
import {
  createSalesReturn,
  updateSalesReturn,
  deleteSalesReturn,
  listSalesReturns,
  getSalesReturn,
} from '../controllers/sales-return.controller';
import { authMiddleware, requirePermission } from '../middlewares/auth.middleware';

const router = Router();

router.use(authMiddleware, requirePermission('manage_sales'));

router.post  ('/',    createSalesReturn);
router.get   ('/',    listSalesReturns);
router.get   ('/:id', getSalesReturn);
router.patch ('/:id', updateSalesReturn);
router.delete('/:id', deleteSalesReturn);

export default router;