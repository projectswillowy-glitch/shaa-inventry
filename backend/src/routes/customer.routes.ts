// src/routes/customer.routes.ts
import { Router } from 'express';
import {
  createCustomer,
  listCustomers,
  getCustomerDropdown,
  getCustomer,
  updateCustomer,
  deleteCustomer,
} from '../controllers/customer.controller';
import { authMiddleware, requirePermission } from '../middlewares/auth.middleware';

const router = Router();

router.use(authMiddleware, requirePermission('manage_customers'));

router.get    ('/dropdown', getCustomerDropdown); // GET  /customers/dropdown
router.post   ('/',         createCustomer);      // POST /customers
router.get    ('/',         listCustomers);       // GET  /customers?page=&limit=&search=&branchId=
router.get    ('/:id',      getCustomer);         // GET  /customers/:id  (full history)
router.patch  ('/:id',      updateCustomer);      // PATCH /customers/:id
router.delete ('/:id',      deleteCustomer);      // DELETE /customers/:id

export default router;