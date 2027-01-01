import { Request, Response } from 'express';
import {
  adjustProductStockService,
  adjustVariantStockService,
  bulkAdjustVariantStockService,
  getProductStockSummaryService,
  listStockSummaryService,
} from '../services/stock.service';

// ── GET /stock ─────────────────────────────────────────────────────────────────
// List all products with stock summary (for stock adjustment page)

export async function listStock(req: Request, res: Response) {
  try {
    const branchId = req.query.branchId as string | undefined;
    const search   = req.query.search   as string | undefined;
    const skip     = parseInt(req.query.skip as string) || 0;
    const take     = parseInt(req.query.take as string) || 50;

    const result = await listStockSummaryService({ branchId, search, skip, take });
    res.json({ success: true, data: result });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// ── GET /stock/:productId ──────────────────────────────────────────────────────
// Get full stock summary for one product (with variant breakdown)

export async function getProductStock(req: Request, res: Response) {
  try {
    const summary = await getProductStockSummaryService(String(req.params.productId));
    res.json({ success: true, data: summary });
  } catch (err: any) {
    const status = err.message === 'Product not found' ? 404 : 500;
    res.status(status).json({ success: false, message: err.message });
  }
}

// ── PATCH /stock/product/:productId ───────────────────────────────────────────
// Adjust stock for a simple product (no variants)
// Body: { stock: number, type?: 'SET' | 'ADD' | 'SUBTRACT' }

export async function adjustProductStock(req: Request, res: Response) {
  try {
    const { stock, type } = req.body;

    if (stock == null || isNaN(Number(stock))) {
      res.status(400).json({ success: false, message: 'stock is required' });
      return;
    }

    const result = await adjustProductStockService({
      productId: String(req.params.productId),
      stock:     Number(stock),
      type,
    });

    res.json({ success: true, data: result });
  } catch (err: any) {
    const status =
      err.message === 'Product not found'                          ? 404 :
      err.message.includes('uses variants')                        ? 422 : 500;
    res.status(status).json({ success: false, message: err.message });
  }
}

// ── PATCH /stock/variant/:variantId ───────────────────────────────────────────
// Adjust stock for a single variant
// Body: { stock: number, type?: 'SET' | 'ADD' | 'SUBTRACT' }

export async function adjustVariantStock(req: Request, res: Response) {
  try {
    const { stock, type } = req.body;

    if (stock == null || isNaN(Number(stock))) {
      res.status(400).json({ success: false, message: 'stock is required' });
      return;
    }

    const result = await adjustVariantStockService({
      variantId: String(req.params.variantId),
      stock:     Number(stock),
      type,
    });

    res.json({ success: true, data: result });
  } catch (err: any) {
    const status = err.message === 'Variant not found' ? 404 : 500;
    res.status(status).json({ success: false, message: err.message });
  }
}

// ── PATCH /stock/product/:productId/bulk ──────────────────────────────────────
// Adjust multiple variants of a product in one request
// Body: { adjustments: [{ variantId, stock, type? }] }

export async function bulkAdjustVariantStock(req: Request, res: Response) {
  try {
    const { adjustments } = req.body;

    if (!Array.isArray(adjustments) || adjustments.length === 0) {
      res.status(400).json({ success: false, message: 'adjustments[] is required' });
      return;
    }

    const results = await bulkAdjustVariantStockService(
      String(req.params.productId),
      adjustments,
    );

    res.json({ success: true, data: results });
  } catch (err: any) {
    const status = err.message === 'Product not found' ? 404 : 500;
    res.status(status).json({ success: false, message: err.message });
  }
}