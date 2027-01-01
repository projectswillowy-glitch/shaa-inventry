// src/controllers/brand.controller.ts
import { Request, Response } from 'express';
import {
  createBrandService,
  listBrandsService,
  getBrandService,
  updateBrandService,
  deleteBrandService,
  createSubBrandService,
  listSubBrandsService,
  getSubBrandService,
  updateSubBrandService,
  deleteSubBrandService,
} from '../services/brand.service';

// ── Brands ────────────────────────────────────────────────────────────────────

export async function createBrand(req: Request, res: Response) {
  try {
    const { name, description } = req.body;
    if (!name) { res.status(400).json({ success: false, message: 'name is required' }); return; }
    const brand = await createBrandService({ name, description });
    res.status(201).json({ success: true, data: brand });
  } catch (err: any) {
    const status = err.message === 'Brand name already exists' ? 409 : 500;
    res.status(status).json({ success: false, message: err.message });
  }
}

export async function listBrands(req: Request, res: Response) {
  try {
    const skip   = parseInt(req.query.skip as string) || 0;
    const take   = parseInt(req.query.take as string) || 50;
    const result = await listBrandsService({ skip, take });
    res.json({ success: true, data: result.brands, total: result.total });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
}

export async function getBrand(req: Request, res: Response) {
  try {
    const brand = await getBrandService(String(req.params.id));
    res.json({ success: true, data: brand });
  } catch (err: any) {
    res.status(404).json({ success: false, message: err.message });
  }
}

export async function updateBrand(req: Request, res: Response) {
  try {
    const brand = await updateBrandService(String(req.params.id), req.body);
    res.json({ success: true, data: brand });
  } catch (err: any) {
    const status = err.message === 'Brand name already exists' ? 409 : 500;
    res.status(status).json({ success: false, message: err.message });
  }
}

export async function deleteBrand(req: Request, res: Response) {
  try {
    const brand = await deleteBrandService(String(req.params.id));
    res.json({ success: true, data: brand });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// ── SubBrands ─────────────────────────────────────────────────────────────────

// GET /brands/sub-brands — flat list, no brandId filter
export async function listAllSubBrands(req: Request, res: Response) {
  try {
    const skip   = parseInt(req.query.skip as string) || 0;
    const take   = parseInt(req.query.take as string) || 50;
    const result = await listSubBrandsService({ skip, take }); // no brandId
    res.json({ success: true, data: result.subBrands, total: result.total });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
}
export async function createSubBrand(req: Request, res: Response) {
  try {
    const { name, description } = req.body;
    const brandId = String(req.params.brandId);

    if (!name) {
      res.status(400).json({
        success: false,
        message: 'name is required'
      });
      return;
    }

    const sb = await createSubBrandService({
      name,
      description,
      brandId
    });

    res.status(201).json({
      success: true,
      data: sb
    });
  } catch (err: any) {
    const status =
      err.message.includes('already exists') ? 409 :
      err.message === 'Parent brand not found' ? 404 :
      500;

    res.status(status).json({
      success: false,
      message: err.message
    });
  }
}

export async function listSubBrands(req: Request, res: Response) {
  try {
    const brandId = String(req.params.brandId);

    const skip = parseInt(req.query.skip as string) || 0;
    const take = parseInt(req.query.take as string) || 100;

    const result = await listSubBrandsService({
      brandId,
      skip,
      take
    });

    res.json({
      success: true,
      data: result.subBrands,
      total: result.total
    });
  } catch (err: any) {
    res.status(500).json({
      success: false,
      message: err.message
    });
  }
}

export async function getSubBrand(req: Request, res: Response) {
  try {
    const sb = await getSubBrandService(String(req.params.subBrandId));
    res.json({ success: true, data: sb });
  } catch (err: any) {
    res.status(404).json({ success: false, message: err.message });
  }
}

export async function updateSubBrand(req: Request, res: Response) {
  try {
    const sb = await updateSubBrandService(String(req.params.subBrandId), req.body);
    res.json({ success: true, data: sb });
  } catch (err: any) {
    const status = err.message.includes('already exists') ? 409
                 : err.message === 'Sub-brand not found'  ? 404
                 : 500;
    res.status(status).json({ success: false, message: err.message });
  }
}

export async function deleteSubBrand(req: Request, res: Response) {
  try {
    const sb = await deleteSubBrandService(String(req.params.subBrandId));
    res.json({ success: true, data: sb });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
}