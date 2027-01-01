// src/controllers/sale.controller.ts
import { Request, Response } from 'express';
import {
  createSaleService,
  listSalesService,
  getSaleService,
  updateSaleService,
  updateSaleStatusService,
  deleteSaleService,
} from '../services/sales.service';

// ── Error classifier ──────────────────────────────────────────────────────────
// Returns the right HTTP status for known error messages

function classifyError(msg: string): number {
  if (msg.includes('not found'))    return 404;
  if (msg.includes('Customer not')) return 400;
  if (msg.includes('Branch not'))   return 400;
    if (msg.includes('Salesman not'))   return 400;   // ← add

  if (msg.includes('Product(s) not')) return 400;
  if (msg.includes('required'))     return 400;
  return 500;
}

// ── POST /sales ────────────────────────────────────────────────────────────────

export async function createSale(req: Request, res: Response) {
  try {
    const { customerId, branchId, salesmanId, salesdate, status, items, salesPayment } = req.body;

    if (!customerId || !branchId || !salesdate) {
      res.status(400).json({
        success: false,
        message: 'customerId, branchId, and salesdate are required',
      });
      return;
    }
    if (!Array.isArray(items) || items.length === 0) {
      res.status(400).json({ success: false, message: 'At least one item is required' });
      return;
    }
    if (!Array.isArray(salesPayment)) {
      res.status(400).json({ success: false, message: 'salesPayment must be an array' });
      return;
    }

    const sale = await createSaleService({
      customerId, branchId, salesmanId, salesdate, status, items, salesPayment,
    });
    res.status(201).json({ success: true, data: sale });
  } catch (err: any) {
    console.error('[createSale]', err.message);
    res.status(classifyError(err.message)).json({ success: false, message: err.message });
  }
}

// ── GET /sales ─────────────────────────────────────────────────────────────────

export async function listSales(req: Request, res: Response) {
  try {
    const page     = parseInt(req.query.page  as string) || 1;
    const limit    = parseInt(req.query.limit as string) || 10;
    const from     = req.query.from     as string | undefined;
    const to       = req.query.to       as string | undefined;
    const branchId = req.query.branchId as string | undefined;

    const result = await listSalesService({ page, limit, from, to, branchId });
    res.json({ success: true, ...result });
  } catch (err: any) {
    console.error('[listSales]', err.message);
    res.status(500).json({ success: false, message: err.message });
  }
}

// ── GET /sales/:id ─────────────────────────────────────────────────────────────

export async function getSale(req: Request, res: Response) {
  try {
    const sale = await getSaleService(String(req.params.id));
    res.json({ success: true, data: sale });
  } catch (err: any) {
    res.status(classifyError(err.message)).json({ success: false, message: err.message });
  }
}

// ── PATCH /sales/:id ───────────────────────────────────────────────────────────

export async function updateSale(req: Request, res: Response) {
  try {
    const { items, salesPayment, status, ...rest } = req.body;

    if (!Array.isArray(items) || items.length === 0) {
      res.status(400).json({ success: false, message: 'At least one item is required' });
      return;
    }

    const sale = await updateSaleService(String(req.params.id), { items, salesPayment, status, ...rest });
    res.json({ success: true, data: sale });
  } catch (err: any) {
    console.error('[updateSale]', err.message);
    res.status(classifyError(err.message)).json({ success: false, message: err.message });
  }
}

// ── PATCH /sales/:id/status ────────────────────────────────────────────────────

export async function updateSaleStatus(req: Request, res: Response) {
  try {
    const { status } = req.body;
    const VALID = ['Ordered', 'Dispatched', 'Cancelled', 'PENDING', 'PARTIAL', 'PAID'];

    if (!status || !VALID.includes(status)) {
      res.status(400).json({
        success: false,
        message: `status must be one of: ${VALID.join(', ')}`,
      });
      return;
    }

    const sale = await updateSaleStatusService(String(req.params.id), status);
    res.json({ success: true, data: sale });
  } catch (err: any) {
    console.error('[updateSaleStatus]', err.message);
    res.status(classifyError(err.message)).json({ success: false, message: err.message });
  }
}

// ── DELETE /sales/:id ──────────────────────────────────────────────────────────

export async function deleteSale(req: Request, res: Response) {
  try {
    const sale = await deleteSaleService(String(req.params.id));
    res.json({ success: true, data: sale });
  } catch (err: any) {
    console.error('[deleteSale]', err.message);
    res.status(classifyError(err.message)).json({ success: false, message: err.message });
  }
}