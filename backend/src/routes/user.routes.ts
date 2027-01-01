import { Router } from 'express';
import { createUser, listUsers, getUser, updateUser, deleteUser } from '../controllers/user.controller';
import { authMiddleware, requirePermission } from '../middlewares/auth.middleware';

const router = Router();

// All user management routes require auth + manage_users permission
router.use(authMiddleware, requirePermission('manage_users'));

router.post  ('/',    createUser);
router.get   ('/',    listUsers);
router.get   ('/:id', getUser);
router.patch ('/:id', updateUser);
router.delete('/:id', deleteUser);

export default router;