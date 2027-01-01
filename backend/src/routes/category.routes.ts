import { Router } from 'express';
import {
  createCategory,
  listCategories,
  getCategoryDropdown,
  getCategory,
  updateCategory,
  deleteCategory,
} from '../controllers/category.controller';
import { authMiddleware, requirePermission } from '../middlewares/auth.middleware';

const router = Router();

router.use(authMiddleware, requirePermission('manage_products'));

// Flat routes before param routes
router.get('/dropdown', getCategoryDropdown);  // GET /categories/dropdown

router.post  ('/',    createCategory);
router.get   ('/',    listCategories);
router.get   ('/:id', getCategory);
router.patch ('/:id', updateCategory);
router.delete('/:id', deleteCategory);

export default router;