// src/routes/expense-category.routes.ts
import { Router } from 'express';
import { createExpenseCategory, listExpenseCategories, updateExpenseCategory, deleteExpenseCategory } from '../controllers/expense-category.controller';
import { authMiddleware, requirePermission } from '../middlewares/auth.middleware';

const router = Router();
router.use(authMiddleware, requirePermission('manage_expenses'));

router.post  ('/',    createExpenseCategory);
router.get   ('/',    listExpenseCategories);
router.patch ('/:id', updateExpenseCategory);
router.delete('/:id', deleteExpenseCategory);

export default router;