// src/controllers/purchase.controller.ts
import { Request, Response } from 'express';
import {
  createPurchaseService,
  listPurchasesService,
  getPurchaseService,
  updatePurchaseService,
  deletePurchaseService,
} from '../services/purchase.service';

// ── POST /purchases ────────────────────────────────────────────────────────────

export async function createPurchase(req: Request, res: Response) {
  try {
    const { purchaseDate, supplierId, branchId, items, payments } = req.body;

    if (!supplierId || !branchId || !Array.isArray(items) || items.length === 0) {
      res.status(400).json({
        success: false,
        message: 'supplierId, branchId, and at least one item are required',
      });
      return;
    }

    if (!Array.isArray(payments)) {
      res.status(400).json({ success: false, message: 'payments must be an array' });
      return;
    }

    const purchase = await createPurchaseService({
      purchaseDate: purchaseDate ? new Date(purchaseDate) : new Date(),
      supplierId,
      branchId,
      items: items.map((i: any) => ({
        productId: i.productId,
        quantity:  Number(i.quantity),
        unitPrice: Number(i.unitPrice),
        total:     Number(i.total ?? (i.quantity * i.unitPrice)),
      })),
      payments: payments.map((p: any) => ({
        amount:        Number(p.amount ?? 0),
        paidOn:        p.paidOn ? new Date(p.paidOn) : new Date(),
        paymentMethod: p.paymentMethod || 'cash',
        paymentNote:   p.paymentNote ?? null,
        dueDate:       p.dueDate ? new Date(p.dueDate) : null,
      })),
    });

    res.status(201).json({ success: true, data: purchase });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// ── GET /purchases ─────────────────────────────────────────────────────────────

export async function listPurchases(req: Request, res: Response) {
  try {
    const page       = parseInt(req.query.page  as string) || 1;
    const limit      = parseInt(req.query.limit as string) || 10;
    const from       = req.query.from       as string | undefined;
    const to         = req.query.to         as string | undefined;
    // ← added: branchId / supplierId are needed by the purchase report page
    const branchId   = req.query.branchId   as string | undefined;
    const supplierId = req.query.supplierId as string | undefined;

    const result = await listPurchasesService({ page, limit, from, to, branchId, supplierId });

    res.json({ success: true, data: result });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// ── GET /purchases/:id ─────────────────────────────────────────────────────────

export async function getPurchase(req: Request, res: Response) {
  try {
    const purchase = await getPurchaseService(String(req.params.id));
    res.json({ success: true, data: purchase });
  } catch (err: any) {
    const status = err.message === 'Purchase not found' ? 404 : 500;
    res.status(status).json({ success: false, message: err.message });
  }
}

// ── PATCH /purchases/:id ───────────────────────────────────────────────────────

export async function updatePurchase(req: Request, res: Response) {
  try {
    const { purchaseDate, supplierId, branchId, items, payments } = req.body;

    const updateData: any = {};

    if (purchaseDate) updateData.purchaseDate = new Date(purchaseDate);
    if (supplierId)   updateData.supplierId   = supplierId;
    if (branchId)     updateData.branchId     = branchId;

    if (Array.isArray(items)) {
      updateData.items = items.map((i: any) => ({
        productId: i.productId,
        quantity:  Number(i.quantity),
        unitPrice: Number(i.unitPrice),
        total:     Number(i.total ?? (i.quantity * i.unitPrice)),
      }));
    }

    if (Array.isArray(payments)) {
      updateData.payments = payments.map((p: any) => ({
        amount:        Number(p.amount ?? 0),
        paidOn:        p.paidOn ? new Date(p.paidOn) : new Date(),
        paymentMethod: p.paymentMethod || 'cash',
        paymentNote:   p.paymentNote ?? null,
        dueDate:       p.dueDate ? new Date(p.dueDate) : null,
      }));
    }

    const purchase = await updatePurchaseService(String(req.params.id), updateData);
    res.json({ success: true, data: purchase });
  } catch (err: any) {
    const status = err.message === 'Purchase not found' ? 404 : 500;
    res.status(status).json({ success: false, message: err.message });
  }
}

// ── DELETE /purchases/:id ──────────────────────────────────────────────────────

export async function deletePurchase(req: Request, res: Response) {
  try {
    const purchase = await deletePurchaseService(String(req.params.id));
    res.json({ success: true, data: purchase });
  } catch (err: any) {
    const status = err.message === 'Purchase not found' ? 404 : 500;
    res.status(status).json({ success: false, message: err.message });
  }
}