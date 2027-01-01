// src/controllers/journal.controller.ts
import { Request, Response } from 'express';
import {
  createJournalVoucherService,
  listJournalVouchersService,
  getJournalVoucherService,
  postJournalVoucherService,
  reverseJournalVoucherService,
  updateJournalVoucherService,
  deleteJournalVoucherService,
} from '../services/journal.service';
import { JournalStatus } from '@prisma/client';

export async function createJournalVoucher(req: Request, res: Response) {
  try {
    const { narration, date, branchId, lines } = req.body;
    if (!narration) { res.status(400).json({ success: false, message: 'narration is required' }); return; }
    if (!branchId)  { res.status(400).json({ success: false, message: 'branchId is required' }); return; }
    if (!date)      { res.status(400).json({ success: false, message: 'date is required' }); return; }
    if (!Array.isArray(lines) || lines.length < 2) {
      res.status(400).json({ success: false, message: 'At least 2 lines required' }); return;
    }

    const voucher = await createJournalVoucherService({ narration, date, branchId, lines });
    res.status(201).json({ success: true, data: voucher });
  } catch (err: any) {
    console.error('[createJournalVoucher]', err);
    const status = err.message.includes('not found') ? 404 : 400;
    res.status(status).json({ success: false, message: err.message });
  }
}

export async function listJournalVouchers(req: Request, res: Response) {
  try {
    const page     = parseInt(req.query.page     as string) || 1;
    const limit    = parseInt(req.query.limit    as string) || 10;
    const branchId = req.query.branchId as string | undefined;
    const from     = req.query.from     as string | undefined;
    const to       = req.query.to       as string | undefined;
    const status   = req.query.status   as JournalStatus | undefined;

    const result = await listJournalVouchersService({ page, limit, branchId, from, to, status });
    res.json({ success: true, ...result });
  } catch (err: any) {
    console.error('[listJournalVouchers]', err);
    res.status(500).json({ success: false, message: err.message });
  }
}

export async function getJournalVoucher(req: Request, res: Response) {
  try {
    const voucher = await getJournalVoucherService(String(req.params.id));
    res.json({ success: true, data: voucher });
  } catch (err: any) {
    const status = err.message === 'Journal voucher not found' ? 404 : 500;
    res.status(status).json({ success: false, message: err.message });
  }
}

export async function updateJournalVoucher(req: Request, res: Response) {
  try {
    const { narration, date, lines } = req.body;
    const voucher = await updateJournalVoucherService(String(req.params.id), { narration, date, lines });
    res.json({ success: true, data: voucher });
  } catch (err: any) {
    console.error('[updateJournalVoucher]', err);
    const status = err.message.includes('not found') ? 404 : 400;
    res.status(status).json({ success: false, message: err.message });
  }
}

export async function postJournalVoucher(req: Request, res: Response) {
  try {
    const voucher = await postJournalVoucherService(String(req.params.id));
    res.json({ success: true, data: voucher });
  } catch (err: any) {
    console.error('[postJournalVoucher]', err);
    const status = err.message.includes('not found') ? 404 : 400;
    res.status(status).json({ success: false, message: err.message });
  }
}

export async function reverseJournalVoucher(req: Request, res: Response) {
  try {
    const voucher = await reverseJournalVoucherService(String(req.params.id));
    res.json({ success: true, data: voucher });
  } catch (err: any) {
    console.error('[reverseJournalVoucher]', err);
    const status = err.message.includes('not found') ? 404 : 400;
    res.status(status).json({ success: false, message: err.message });
  }
}

export async function deleteJournalVoucher(req: Request, res: Response) {
  try {
    const voucher = await deleteJournalVoucherService(String(req.params.id));
    res.json({ success: true, data: voucher });
  } catch (err: any) {
    console.error('[deleteJournalVoucher]', err);
    const status = err.message.includes('not found') ? 404 : 400;
    res.status(status).json({ success: false, message: err.message });
  }
}