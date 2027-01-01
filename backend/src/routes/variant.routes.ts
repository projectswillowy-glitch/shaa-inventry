import { Router } from 'express';
import { createVariant, updateVariant, adjustVariantStock, deleteVariant } from '../controllers/variant.controller';
import { authMiddleware, requirePermission } from '../middlewares/auth.middleware';

const router = Router();
router.use(authMiddleware, requirePermission('manage_products'));
router.patch('/:id/stock', adjustVariantStock);

router.patch('/:id',       updateVariant);
router.delete('/:id',      deleteVariant);

export default router;