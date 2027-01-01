// src/controllers/expense-category.controller.ts
import { Request, Response } from 'express';
import {
  createExpenseCategoryService,
  listExpenseCategoriesService,
  updateExpenseCategoryService,
  deleteExpenseCategoryService,
} from '../services/expense.service';

export async function createExpenseCategory(req: Request, res: Response) {
  try {
    const { name, description } = req.body;
    if (!name) { res.status(400).json({ success: false, message: 'name is required' }); return; }
    const category = await createExpenseCategoryService({ name, description });
    res.status(201).json({ success: true, data: category });
  } catch (err: any) {
    console.error('[createExpenseCategory]', err);
    res.status(400).json({ success: false, message: err.message });
  }
}

export async function listExpenseCategories(req: Request, res: Response) {
  try {
    const categories = await listExpenseCategoriesService();
    res.json({ success: true, data: categories });
  } catch (err: any) {
    console.error('[listExpenseCategories]', err);
    res.status(500).json({ success: false, message: err.message });
  }
}

export async function updateExpenseCategory(req: Request, res: Response) {
  try {
    const { name, description } = req.body;
    const updated = await updateExpenseCategoryService(String(req.params.id), { name, description });
    res.json({ success: true, data: updated });
  } catch (err: any) {
    console.error('[updateExpenseCategory]', err);
    const status = err.message === 'Category not found' ? 404 : 400;
    res.status(status).json({ success: false, message: err.message });
  }
}

export async function deleteExpenseCategory(req: Request, res: Response) {
  try {
    const deleted = await deleteExpenseCategoryService(String(req.params.id));
    res.json({ success: true, data: deleted });
  } catch (err: any) {
    console.error('[deleteExpenseCategory]', err);
    const status = err.message === 'Category not found' ? 404 : 400;
    res.status(status).json({ success: false, message: err.message });
  }
}