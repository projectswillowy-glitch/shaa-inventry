import { Router } from 'express';
import {
  createBalancePayment,
  listBalancePayments,
  deleteBalancePayment,
} from '../controllers/balance-payment.controller';
import { authMiddleware, requirePermission } from '../middlewares/auth.middleware';

const router = Router();
router.use(authMiddleware, requirePermission('manage_suppliers'));

router.post   ('/',    createBalancePayment);
router.get    ('/',    listBalancePayments);
router.delete ('/:id', deleteBalancePayment);

export default router;