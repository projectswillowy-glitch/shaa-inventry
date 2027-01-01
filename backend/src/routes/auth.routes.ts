import { Router } from 'express';
import { login, logout, refresh, me } from '../controllers/auth.controller';
import { authMiddleware } from '../middlewares/auth.middleware';

const router = Router();

router.post('/login',   login);
router.post('/logout',  logout);
router.post('/refresh', refresh);
router.get ('/me',      authMiddleware, me);

export default router;