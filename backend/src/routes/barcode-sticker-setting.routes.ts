import { Router } from 'express';
import { authMiddleware, requirePermission } from '../middlewares/auth.middleware';
import * as controller from '../controllers/barcode-sticker-setting.controller';

const router = Router();
router.use(authMiddleware, requirePermission('manage_products'));
router.get('/', controller.listBarcodeStickerSettings);
router.get('/active', controller.getActiveBarcodeStickerSetting);
router.post('/', controller.createBarcodeStickerSetting);
router.patch('/:id', controller.updateBarcodeStickerSetting);
router.post('/:id/default', controller.setDefaultBarcodeStickerSetting);
router.delete('/:id', controller.deleteBarcodeStickerSetting);
export default router;
