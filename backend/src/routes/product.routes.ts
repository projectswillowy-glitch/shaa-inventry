// src/routes/product.routes.ts
import { Router } from 'express';
import {
  createProduct,
  listProducts,
  getProductDropdown,
  getProduct,
  updateProduct,
  deleteProduct,
} from '../controllers/product.controller';
import { authMiddleware, requirePermission } from '../middlewares/auth.middleware';
import { generateVariants, listVariants, createVariant } from '../controllers/variant.controller';

const router = Router();

router.use(authMiddleware, requirePermission('manage_products'));

// Flat routes before param routes
router.get('/dropdown', getProductDropdown);   // GET /products/dropdown

router.post  ('/',    createProduct);
router.get   ('/',    listProducts);
router.get   ('/:id', getProduct);
router.patch ('/:id', updateProduct);
router.delete('/:id', deleteProduct);
router.get ('/:id/variants',          listVariants);
router.post('/:id/variants',          createVariant);
export default router;

