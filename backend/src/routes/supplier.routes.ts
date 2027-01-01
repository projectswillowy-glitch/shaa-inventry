import { Router } from 'express';
import {
  createSupplier,
  listSuppliers,
  getSupplier,
  updateSupplier,
  deleteSupplier,
  listSuppliersDropdown,
} from '../controllers/supplier.controller';
import { authMiddleware, requirePermission } from '../middlewares/auth.middleware';

const router = Router();
router.use(authMiddleware, requirePermission('manage_suppliers'));

router.get    ('/dropdown', listSuppliersDropdown);
router.post   ('/',         createSupplier);
router.get    ('/',         listSuppliers);
router.get    ('/:id',      getSupplier);
router.patch  ('/:id',      updateSupplier);
router.delete ('/:id',      deleteSupplier);

export default router;