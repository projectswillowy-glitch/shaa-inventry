import { Request, Response } from 'express';
import {
  createCategoryService,
  listCategoriesService,
  getCategoryService,
  updateCategoryService,
  deleteCategoryService,
  getCategoryDropdownService,
} from '../services/category.service';

// ── POST /categories ───────────────────────────────────────────────────────────

export async function createCategory(req: Request, res: Response) {
  try {
    const { name, description } = req.body;

    if (!name) {
      res.status(400).json({ success: false, message: 'name is required' });
      return;
    }

    const category = await createCategoryService({ name, description });
    res.status(201).json({ success: true, data: category });
  } catch (err: any) {
    const status = err.message === 'Category already exists' ? 409 : 500;
    res.status(status).json({ success: false, message: err.message });
  }
}

// ── GET /categories ────────────────────────────────────────────────────────────

export async function listCategories(req: Request, res: Response) {
  try {
    const search = req.query.search as string | undefined;
    const skip   = parseInt(req.query.skip  as string) || 0;
    const take   = parseInt(req.query.take  as string) || 50;

    const result = await listCategoriesService({ search, skip, take });
    res.json({ success: true, data: result });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// ── GET /categories/dropdown ───────────────────────────────────────────────────

export async function getCategoryDropdown(req: Request, res: Response) {
  try {
    const categories = await getCategoryDropdownService();
    res.json({ success: true, data: categories });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// ── GET /categories/:id ────────────────────────────────────────────────────────

export async function getCategory(req: Request, res: Response) {
  try {
    const category = await getCategoryService(String(req.params.id));
    res.json({ success: true, data: category });
  } catch (err: any) {
    res.status(404).json({ success: false, message: err.message });
  }
}

// ── PATCH /categories/:id ──────────────────────────────────────────────────────

export async function updateCategory(req: Request, res: Response) {
  try {
    const category = await updateCategoryService(String(req.params.id), req.body);
    res.json({ success: true, data: category });
  } catch (err: any) {
    const status = err.message === 'Category already exists' ? 409 : 500;
    res.status(status).json({ success: false, message: err.message });
  }
}

// ── DELETE /categories/:id ─────────────────────────────────────────────────────

export async function deleteCategory(req: Request, res: Response) {
  try {
    const category = await deleteCategoryService(String(req.params.id));
    res.json({ success: true, data: category });
  } catch (err: any) {
    const status = err.message === 'Category not found' ? 404 : 500;
    res.status(status).json({ success: false, message: err.message });
  }
}