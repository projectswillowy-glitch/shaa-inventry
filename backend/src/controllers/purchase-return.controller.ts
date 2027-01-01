// src/controllers/purchase-return.controller.ts
import { Request, Response } from 'express';
import {
  createPurchaseReturnService,
  listPurchaseReturnsService,
  getPurchaseReturnService,
  updatePurchaseReturnService,
  deletePurchaseReturnService,
} from '../services/purchase-return.service';

// ── POST /purchase-returns ─────────────────────────────────────────────────────

export async function createPurchaseReturn(req: Request, res: Response) {
  try {
    const { returnDate, purchaseId, supplierId, branchId, items } = req.body;

    if (!supplierId || !branchId || !purchaseId || !Array.isArray(items) || items.length === 0) {
      res.status(400).json({
        success: false,
        message: 'purchaseId, supplierId, branchId, and at least one item are required',
      });
      return;
    }

    const purchaseReturn = await createPurchaseReturnService({
      returnDate: returnDate ? new Date(returnDate) : new Date(),
      purchaseId,
      supplierId,
      branchId,
      items: items.map((i: any) => ({
        productId: i.productId,
        quantity:  Number(i.quantity),
        unitPrice: Number(i.unitPrice),
        total:     Number(i.total ?? (i.quantity * i.unitPrice)),
      })),
    });

    res.status(201).json({ success: true, data: purchaseReturn });
  } catch (err: any) {
    const status = err.message === 'Purchase not found' ? 404 : 500;
    res.status(status).json({ success: false, message: err.message });
  }
}

// ── GET /purchase-returns ──────────────────────────────────────────────────────

export async function listPurchaseReturns(req: Request, res: Response) {
  try {
    const page  = parseInt(req.query.page  as string) || 1;
    const limit = parseInt(req.query.limit as string) || 10;
    const from  = req.query.from as string | undefined;
    const to    = req.query.to   as string | undefined;

    const result = await listPurchaseReturnsService({ page, limit, from, to });

    res.json({ success: true, data: result });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// ── GET /purchase-returns/:id ──────────────────────────────────────────────────

export async function getPurchaseReturn(req: Request, res: Response) {
  try {
    const purchaseReturn = await getPurchaseReturnService(String(req.params.id));
    res.json({ success: true, data: purchaseReturn });
  } catch (err: any) {
    const status = err.message === 'Purchase return not found' ? 404 : 500;
    res.status(status).json({ success: false, message: err.message });
  }
}

// ── PATCH /purchase-returns/:id ────────────────────────────────────────────────

export async function updatePurchaseReturn(req: Request, res: Response) {
  try {
    const { returnDate, purchaseId, supplierId, branchId, items } = req.body;

    const updateData: any = {};

    if (returnDate)  updateData.returnDate  = new Date(returnDate);
    if (purchaseId)  updateData.purchaseId  = purchaseId;
    if (supplierId)  updateData.supplierId  = supplierId;
    if (branchId)    updateData.branchId    = branchId;

    if (Array.isArray(items)) {
      updateData.items = items.map((i: any) => ({
        productId: i.productId,
        quantity:  Number(i.quantity),
        unitPrice: Number(i.unitPrice),
        total:     Number(i.total ?? (i.quantity * i.unitPrice)),
      }));
    }

    const purchaseReturn = await updatePurchaseReturnService(String(req.params.id), updateData);
    res.json({ success: true, data: purchaseReturn });
  } catch (err: any) {
    const status = err.message === 'Purchase return not found' ? 404 : 500;
    res.status(status).json({ success: false, message: err.message });
  }
}

// ── DELETE /purchase-returns/:id ───────────────────────────────────────────────

export async function deletePurchaseReturn(req: Request, res: Response) {
  try {
    const purchaseReturn = await deletePurchaseReturnService(String(req.params.id));
    res.json({ success: true, data: purchaseReturn });
  } catch (err: any) {
    const status = err.message === 'Purchase return not found' ? 404 : 500;
    res.status(status).json({ success: false, message: err.message });
  }
}