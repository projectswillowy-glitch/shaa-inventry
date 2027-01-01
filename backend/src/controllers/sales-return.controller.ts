// src/controllers/sales-return.controller.ts
import { Request, Response } from 'express';
import {
  createSalesReturnService,
  updateSalesReturnService,
  deleteSalesReturnService,
  listSalesReturnsService,
  getSalesReturnService,
} from '../services/sales-return.service';

const VALID_REFUND_METHODS = ['original', 'cash', 'credit'];

function normalizeItems(items: any[] | undefined) {
  return (items ?? []).map((i) => ({
    productId: String(i.productId ?? ''),
    quantity: Number(i.quantity ?? 0),
  }));
}

function normalizeExchangeItems(items: any[] | undefined) {
  return (items ?? []).map((i) => ({
    productId: String(i.productId ?? ''),
    quantity: Number(i.quantity ?? 0),
    unitPrice: i.unitPrice != null ? Number(i.unitPrice) : undefined,
    total: i.total != null ? Number(i.total) : undefined,
    purchasePrice: i.purchasePrice != null ? Number(i.purchasePrice) : undefined,
  }));
}

export async function createSalesReturn(req: Request, res: Response) {
  try {
    const { saleId, refundMethod, reason, items, exchangeItems, extraPayment } = req.body;

    if (!saleId) {
      res.status(400).json({ success: false, message: 'saleId is required' });
      return;
    }
    if (!refundMethod || !VALID_REFUND_METHODS.includes(String(refundMethod).toLowerCase())) {
      res.status(400).json({ success: false, message: `refundMethod must be one of: ${VALID_REFUND_METHODS.join(', ')}` });
      return;
    }
    if (!Array.isArray(items) || items.length === 0) {
      res.status(400).json({ success: false, message: 'At least one returned item is required' });
      return;
    }

    const salesReturn = await createSalesReturnService({
      saleId,
      refundMethod,
      reason,
      items: normalizeItems(items),
      exchangeItems: normalizeExchangeItems(exchangeItems),
      extraPayment: extraPayment
        ? {
            amount: Number(extraPayment.amount ?? 0),
            paymentMethod: String(extraPayment.paymentMethod ?? 'cash'),
            paymentNote: extraPayment.paymentNote ?? 'Exchange balance payment',
          }
        : null,
    });

    res.status(201).json({ success: true, data: salesReturn });
  } catch (err: any) {
    console.error('[createSalesReturn]', err);
    const status = err.message === 'Sale not found' ? 404 : 400;
    res.status(status).json({ success: false, message: err.message });
  }
}

export async function updateSalesReturn(req: Request, res: Response) {
  try {
    const id = String(req.params.id);
    const { refundMethod, reason, items, exchangeItems, extraPayment } = req.body;

    if (refundMethod && !VALID_REFUND_METHODS.includes(String(refundMethod).toLowerCase())) {
      res.status(400).json({ success: false, message: `refundMethod must be one of: ${VALID_REFUND_METHODS.join(', ')}` });
      return;
    }
    if (items !== undefined && (!Array.isArray(items) || items.length === 0)) {
      res.status(400).json({ success: false, message: 'items must be a non-empty array' });
      return;
    }

    const updated = await updateSalesReturnService(id, {
      refundMethod,
      reason,
      items: items !== undefined ? normalizeItems(items) : undefined,
      exchangeItems: exchangeItems !== undefined ? normalizeExchangeItems(exchangeItems) : undefined,
      extraPayment: extraPayment
        ? {
            amount: Number(extraPayment.amount ?? 0),
            paymentMethod: String(extraPayment.paymentMethod ?? 'cash'),
            paymentNote: extraPayment.paymentNote ?? 'Exchange balance payment',
          }
        : undefined,
    });

    res.json({ success: true, data: updated });
  } catch (err: any) {
    console.error('[updateSalesReturn]', err);
    const status = err.message === 'Refund not found' ? 404 : 400;
    res.status(status).json({ success: false, message: err.message });
  }
}

export async function deleteSalesReturn(req: Request, res: Response) {
  try {
    const deleted = await deleteSalesReturnService(String(req.params.id));
    res.json({ success: true, data: deleted });
  } catch (err: any) {
    console.error('[deleteSalesReturn]', err);
    const status = err.message === 'Refund not found' ? 404 : 500;
    res.status(status).json({ success: false, message: err.message });
  }
}

export async function listSalesReturns(req: Request, res: Response) {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 10;
    const saleId = req.query.saleId as string | undefined;
    const branchId = req.query.branchId as string | undefined;

    const result = await listSalesReturnsService({ page, limit, saleId, branchId });
    res.json({ success: true, ...result });
  } catch (err: any) {
    console.error('[listSalesReturns]', err);
    res.status(500).json({ success: false, message: err.message });
  }
}

export async function getSalesReturn(req: Request, res: Response) {
  try {
    const salesReturn = await getSalesReturnService(String(req.params.id));
    res.json({ success: true, data: salesReturn });
  } catch (err: any) {
    const status = err.message === 'Refund not found' ? 404 : 500;
    res.status(status).json({ success: false, message: err.message });
  }
}
