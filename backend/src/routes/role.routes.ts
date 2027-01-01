import { Router } from 'express';
import { authMiddleware } from '../middlewares/auth.middleware';
import {
  listRoles,
  getRole,
  createRole,
  updateRole,
  deleteRole,
  toggleRoleStatus,
} from '../controllers/role.controller';

const router = Router();

// All role routes require authentication
router.use(authMiddleware);

router.get   ('/',                listRoles);
router.get   ('/:id',             getRole);
router.post  ('/',                createRole);
router.patch ('/:id',             updateRole);
router.delete('/:id',             deleteRole);
router.patch ('/:id/toggle-status', toggleRoleStatus);

export default router;