// src/routes/sale.routes.ts
import { Router } from 'express';
import {
  createSale,
  listSales,
  getSale,
  updateSale,
  updateSaleStatus,
  deleteSale,
} from '../controllers/sale.controller';
import { authMiddleware, requirePermission } from '../middlewares/auth.middleware';

const router = Router();

router.use(authMiddleware, requirePermission('manage_sales'));

router.post  ('/',            createSale);       // POST   /sales
router.get   ('/',            listSales);        // GET    /sales?page=1&limit=10&from=&to=&branchId=
router.get   ('/:id',        getSale);          // GET    /sales/:id
router.patch ('/:id',        updateSale);       // PATCH  /sales/:id
router.patch ('/:id/status', updateSaleStatus); // PATCH  /sales/:id/status  { status: "Dispatched" }
router.delete('/:id',        deleteSale);       // DELETE /sales/:id

export default router;