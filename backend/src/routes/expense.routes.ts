// src/routes/expense.routes.ts
import { Router } from 'express';
import { createExpense, listExpenses, getExpense, updateExpense, deleteExpense } from '../controllers/expense.controller';
import { authMiddleware, requirePermission } from '../middlewares/auth.middleware';

const router = Router();
router.use(authMiddleware, requirePermission('manage_expenses'));

router.post  ('/',    createExpense);
router.get   ('/',    listExpenses);
router.get   ('/:id', getExpense);
router.patch ('/:id', updateExpense);
router.delete('/:id', deleteExpense);

export default router;