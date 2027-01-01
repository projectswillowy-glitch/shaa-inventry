import { Router } from 'express';
import { getBackupSummary, downloadDatabaseBackup } from '../controllers/backup.controller';
import { authMiddleware } from '../middlewares/auth.middleware';

const router = Router();

// Allow authenticated staff/admin
router.use(authMiddleware);

router.get('/summary', getBackupSummary);
router.get('/download', downloadDatabaseBackup);

export default router;

