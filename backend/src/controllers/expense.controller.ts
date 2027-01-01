// src/controllers/expense.controller.ts
import { Request, Response } from 'express';
import {
  createExpenseService,
  listExpensesService,
  getExpenseService,
  updateExpenseService,
  deleteExpenseService,
} from '../services/expense.service';

export async function createExpense(req: Request, res: Response) {
  try {
    const { title, amount, expenseDate, description, categoryId, branchId } = req.body;
    if (!title)       { res.status(400).json({ success: false, message: 'title is required' }); return; }
    if (!amount)      { res.status(400).json({ success: false, message: 'amount is required' }); return; }
    if (!categoryId)  { res.status(400).json({ success: false, message: 'categoryId is required' }); return; }
    if (!branchId)    { res.status(400).json({ success: false, message: 'branchId is required' }); return; }

    const expense = await createExpenseService({ title, amount: Number(amount), expenseDate: expenseDate ?? new Date(), description, categoryId, branchId });
    res.status(201).json({ success: true, data: expense });
  } catch (err: any) {
    console.error('[createExpense]', err);
    const status = err.message.includes('not found') ? 404 : 400;
    res.status(status).json({ success: false, message: err.message });
  }
}

export async function listExpenses(req: Request, res: Response) {
  try {
    const page       = parseInt(req.query.page       as string) || 1;
    const limit      = parseInt(req.query.limit      as string) || 10;
    const from       = req.query.from       as string | undefined;
    const to         = req.query.to         as string | undefined;
    const branchId   = req.query.branchId   as string | undefined;
    const categoryId = req.query.categoryId as string | undefined;

    const result = await listExpensesService({ page, limit, from, to, branchId, categoryId });
    res.json({ success: true, ...result });
  } catch (err: any) {
    console.error('[listExpenses]', err);
    res.status(500).json({ success: false, message: err.message });
  }
}

export async function getExpense(req: Request, res: Response) {
  try {
    const expense = await getExpenseService(String(req.params.id));
    res.json({ success: true, data: expense });
  } catch (err: any) {
    const status = err.message === 'Expense not found' ? 404 : 500;
    res.status(status).json({ success: false, message: err.message });
  }
}

export async function updateExpense(req: Request, res: Response) {
  try {
    const { title, amount, expenseDate, description, categoryId, branchId } = req.body;
    const updated = await updateExpenseService(String(req.params.id), {
      title, description, categoryId, branchId,
      ...(amount      !== undefined && { amount:      Number(amount) }),
      ...(expenseDate !== undefined && { expenseDate }),
    });
    res.json({ success: true, data: updated });
  } catch (err: any) {
    console.error('[updateExpense]', err);
    const status = err.message === 'Expense not found' ? 404 : 400;
    res.status(status).json({ success: false, message: err.message });
  }
}

export async function deleteExpense(req: Request, res: Response) {
  try {
    const deleted = await deleteExpenseService(String(req.params.id));
    res.json({ success: true, data: deleted });
  } catch (err: any) {
    console.error('[deleteExpense]', err);
    const status = err.message === 'Expense not found' ? 404 : 500;
    res.status(status).json({ success: false, message: err.message });
  }
}