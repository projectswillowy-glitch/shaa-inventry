import { Router } from 'express';
import {
  createVariation, listVariations,
  getVariation, updateVariation, deleteVariation,
} from '../controllers/variation.controller';
import { authMiddleware, requirePermission } from '../middlewares/auth.middleware';

const router = Router();
router.use(authMiddleware, requirePermission('manage_products'));

router.post  ('/',    createVariation);
router.get   ('/',    listVariations);
router.get   ('/:id', getVariation);
router.patch ('/:id', updateVariation);
router.delete('/:id', deleteVariation);

export default router;