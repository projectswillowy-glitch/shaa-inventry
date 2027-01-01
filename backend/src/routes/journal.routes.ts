// src/routes/journal.routes.ts
import { Router } from 'express';
import {
  createJournalVoucher,
  listJournalVouchers,
  getJournalVoucher,
  updateJournalVoucher,
  postJournalVoucher,
  reverseJournalVoucher,
  deleteJournalVoucher,
} from '../controllers/journal.controller';
import { authMiddleware, requirePermission } from '../middlewares/auth.middleware';

const router = Router();
router.use(authMiddleware, requirePermission('manage_journal'));

router.post  ('/',           createJournalVoucher);   // create DRAFT
router.get   ('/',           listJournalVouchers);    // list with filters
router.get   ('/:id',        getJournalVoucher);      // get single
router.patch ('/:id',        updateJournalVoucher);   // edit DRAFT only
router.post  ('/:id/post',   postJournalVoucher);     // DRAFT → POSTED
router.post  ('/:id/reverse',reverseJournalVoucher);  // POSTED → REVERSED + mirror entry
router.delete('/:id',        deleteJournalVoucher);   // delete DRAFT only

export default router;