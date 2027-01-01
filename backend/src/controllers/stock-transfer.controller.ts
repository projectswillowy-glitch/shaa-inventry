// src/controllers/stock-transfer.controller.ts
import { Request, Response } from 'express';
import {
  createStockTransferService,
  listStockTransfersService,
  getStockTransferService,
  cancelStockTransferService,
} from '../services/stock-transfer.service';

// ── POST /stock-transfers ──────────────────────────────────────────────────────

export async function createStockTransfer(req: Request, res: Response) {
  try {
    const { fromBranchId, toBranchId, note, items } = req.body;

    if (!fromBranchId || !toBranchId) {
      res.status(400).json({
        success: false,
        message: 'fromBranchId and toBranchId are required',
      });
      return;
    }

    if (!Array.isArray(items) || items.length === 0) {
      res.status(400).json({
        success: false,
        message: 'At least one item is required',
      });
      return;
    }

    for (const item of items) {
      if (!item.productId || !item.quantity || item.quantity < 1) {
        res.status(400).json({
          success: false,
          message: 'Each item must have a valid productId and quantity >= 1',
        });
        return;
      }
    }

    const transfer = await createStockTransferService({
      fromBranchId,
      toBranchId,
      note,
      items: items.map((i: any) => ({
        productId: String(i.productId),
        quantity:  Number(i.quantity),
      })),
    });

    res.status(201).json({ success: true, data: transfer });
  } catch (err: any) {
    const knownErrors: Record<string, number> = {
      'Source and destination branches cannot be the same': 400,
      'Source branch not found': 404,
      'Destination branch not found': 404,
    };
    const isKnown   = Object.keys(knownErrors).some((msg) => err.message.startsWith(msg));
    const isStock   = err.message.startsWith('Insufficient stock') || err.message.startsWith('Product not found in source');
    const status    = knownErrors[err.message] ?? (isStock ? 422 : 500);
    res.status(status).json({ success: false, message: err.message });
  }
}

// ── GET /stock-transfers ───────────────────────────────────────────────────────

export async function listStockTransfers(req: Request, res: Response) {
  try {
    const skip         = parseInt(req.query.skip  as string) || 0;
    const take         = parseInt(req.query.take  as string) || 10;
    const page         = parseInt(req.query.page  as string) || 1;
    const limit        = parseInt(req.query.limit as string) || 10;
    const branchId     = req.query.branchId     as string | undefined;
    const fromBranchId = req.query.fromBranchId as string | undefined;
    const toBranchId   = req.query.toBranchId   as string | undefined;
    const status       = req.query.status       as string | undefined;
    const search       = req.query.search       as string | undefined;

    const effectiveSkip = req.query.skip ? skip : (page - 1) * limit;
    const effectiveTake = req.query.skip ? take : limit;

    const result = await listStockTransfersService({
      skip: effectiveSkip,
      take: effectiveTake,
      branchId,
      fromBranchId,
      toBranchId,
      status: status as any,
      search,
    });

    const totalPages  = Math.ceil(result.total / effectiveTake);
    const currentPage = req.query.skip ? Math.floor(effectiveSkip / effectiveTake) + 1 : page;

    res.json({
      success: true,
      data: {
        transfers: result.transfers,
        metadata: {
          totalCount:  result.total,
          totalPages,
          currentPage,
          hasNextPage: currentPage < totalPages,
          hasPrevPage: currentPage > 1,
        },
      },
    });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// ── GET /stock-transfers/:id ───────────────────────────────────────────────────

export async function getStockTransfer(req: Request, res: Response) {
  try {
    const transfer = await getStockTransferService(String(req.params.id));
    res.json({ success: true, data: transfer });
  } catch (err: any) {
    const status = err.message === 'Stock transfer not found' ? 404 : 500;
    res.status(status).json({ success: false, message: err.message });
  }
}

// ── PATCH /stock-transfers/:id/cancel ─────────────────────────────────────────

export async function cancelStockTransfer(req: Request, res: Response) {
  try {
    const transfer = await cancelStockTransferService(String(req.params.id));
    res.json({ success: true, data: transfer });
  } catch (err: any) {
    const status =
      err.message === 'Stock transfer not found'     ? 404 :
      err.message === 'Transfer is already cancelled' ? 409 : 500;
    res.status(status).json({ success: false, message: err.message });
  }
}