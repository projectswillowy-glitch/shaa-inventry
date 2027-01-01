// src/controllers/dashboard.controller.ts
import { Request, Response } from 'express';
import {
  getDashboardStatsService,
  getMonthlyDataService,
  getOptimizedDashboardService,
} from '../services/dashboard.service';

// ── GET /dashboard ─────────────────────────────────────────────────────────────
// Returns summary stats + recent activity (lightweight)

export async function getDashboardStats(req: Request, res: Response) {
  try {
    const branchId = req.query.branchId as string | undefined;
    const data     = await getDashboardStatsService(branchId);
    res.json({ success: true, data });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// ── GET /dashboard/monthly ─────────────────────────────────────────────────────
// Returns last-30-days sales + purchases keyed by date

export async function getMonthlyData(req: Request, res: Response) {
  try {
    const branchId = req.query.branchId as string | undefined;
    const data     = await getMonthlyDataService(branchId);
    res.json({ success: true, data });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// ── GET /dashboard/optimized ───────────────────────────────────────────────────
// Single round-trip returning everything the dashboard page needs

export async function getOptimizedDashboard(req: Request, res: Response) {
  try {
    const branchId = req.query.branchId as string | undefined;
    const data     = await getOptimizedDashboardService(branchId);
    res.json({ success: true, data });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
}