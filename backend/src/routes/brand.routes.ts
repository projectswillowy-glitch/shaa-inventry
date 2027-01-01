// src/routes/brand.routes.ts
import { Router } from 'express';
import {
  createBrand,
  listBrands,
  getBrand,
  updateBrand,
  deleteBrand,
  listAllSubBrands,
  createSubBrand,
  listSubBrands,
  getSubBrand,
  updateSubBrand,
  deleteSubBrand,
} from '../controllers/brand.controller';
import { authMiddleware, requirePermission } from '../middlewares/auth.middleware';

const router = Router();

router.use(authMiddleware, requirePermission('manage_brands'));

// ── IMPORTANT: flat routes MUST come before /:id param routes ─────────────────
// Otherwise Express matches "sub-brands" as the :id param → "Brand not found"

// GET /brands/sub-brands  (flat list of all sub-brands, no brandId filter)
router.get('/sub-brands', listAllSubBrands);

// ── /brands ───────────────────────────────────────────────────────────────────
router.post  ('/',    createBrand);
router.get   ('/',    listBrands);
router.get   ('/:id', getBrand);
router.patch ('/:id', updateBrand);
router.delete('/:id', deleteBrand);

// ── /brands/:brandId/sub-brands ───────────────────────────────────────────────
router.post  ('/:brandId/sub-brands',             createSubBrand);
router.get   ('/:brandId/sub-brands',             listSubBrands);
router.get   ('/:brandId/sub-brands/:subBrandId', getSubBrand);
router.patch ('/:brandId/sub-brands/:subBrandId', updateSubBrand);
router.delete('/:brandId/sub-brands/:subBrandId', deleteSubBrand);

export default router;