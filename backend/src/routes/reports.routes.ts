// src/routes/reports.routes.ts
import { Router } from 'express';
import { getTrialBalance, getLedger, getBalanceSheet, getGstReport, getContactReport } from '../controllers/reports.controller';
import { authMiddleware, requirePermission } from '../middlewares/auth.middleware';

const router = Router();
router.use(authMiddleware, requirePermission('view_reports'));

router.get('/trial-balance', getTrialBalance);
router.get('/ledger',        getLedger);
router.get('/balance-sheet', getBalanceSheet);
router.get('/gst',           getGstReport);
router.get('/contact',       getContactReport);

export default router;