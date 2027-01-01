// src/routes/dashboard.routes.ts
import { Router } from 'express';
import {
  getDashboardStats,
  getMonthlyData,
  getOptimizedDashboard,
} from '../controllers/dashboard.controller';
import { authMiddleware, requirePermission } from '../middlewares/auth.middleware';

const router = Router();

router.use(authMiddleware, requirePermission('view_dashboard'));

// GET /dashboard             — summary stats + recent activity
router.get('/',          getDashboardStats);

// GET /dashboard/monthly     — last 30 days sales & purchases by day
router.get('/monthly',   getMonthlyData);

// GET /dashboard/optimized   — everything in one round-trip
router.get('/optimized', getOptimizedDashboard);

export default router;