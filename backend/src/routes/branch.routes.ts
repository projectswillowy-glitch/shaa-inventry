import { Router } from 'express';
import { authMiddleware } from '../middlewares/auth.middleware';
import {
  listBranches,
  getBranch,
  branchDropdown,
  createBranch,
  updateBranch,
  deleteBranch,
} from '../controllers/branch.controller';

const router = Router();

// All branch routes require authentication
router.use(authMiddleware);

router.get   ('/dropdown', branchDropdown);   // ← before /:id so it doesn't get swallowed
router.get   ('/',         listBranches);
router.get   ('/:id',      getBranch);
router.post  ('/',         createBranch);
router.patch ('/:id',      updateBranch);
router.delete('/:id',      deleteBranch);

export default router;