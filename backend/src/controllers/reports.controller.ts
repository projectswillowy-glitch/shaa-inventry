// src/controllers/reports.controller.ts
import { Request, Response } from 'express';
import {
  getTrialBalanceService,
  getLedgerService,
  getBalanceSheetService,
  getGstReportService,
  getContactReportService,
} from '../services/reports.service';

export async function getTrialBalance(req: Request, res: Response) {
  try {
    const { from, to, branchId } = req.query as Record<string, string>;
    const result = await getTrialBalanceService({ from, to, branchId });
    res.json({ success: true, data: result });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
}

export async function getLedger(req: Request, res: Response) {
  try {
    const { from, to, branchId, accountCode } = req.query as Record<string, string>;
    if (!accountCode) { res.status(400).json({ success: false, message: 'accountCode is required' }); return; }
    const result = await getLedgerService({ from, to, branchId, accountCode });
    res.json({ success: true, data: result });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
}

export async function getBalanceSheet(req: Request, res: Response) {
  try {
    const { from, to, branchId } = req.query as Record<string, string>;
    const result = await getBalanceSheetService({ from, to, branchId });
    res.json({ success: true, data: result });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
}

export async function getGstReport(req: Request, res: Response) {
  try {
    const { from, to, branchId } = req.query as Record<string, string>;
    const result = await getGstReportService({ from, to, branchId });
    res.json({ success: true, data: result });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
}

export async function getContactReport(req: Request, res: Response) {
  try {
    const { page, limit, customerId, supplierId } = req.query as Record<string, string>;
    const result = await getContactReportService({
      page: page ? parseInt(page, 10) : 1,
      limit: limit ? parseInt(limit, 10) : 10,
      customerId,
      supplierId,
    });
    res.json({ success: true, data: result });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
}