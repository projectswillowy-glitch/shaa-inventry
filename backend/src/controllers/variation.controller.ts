import { Request, Response } from 'express';
import {
  createVariationService,
  listVariationsService,
  getVariationService,
  updateVariationService,
  deleteVariationService,
} from '../services/variation.service';

export async function createVariation(req: Request, res: Response) {
  try {
    const { name, values } = req.body;
    if (!name || !Array.isArray(values) || values.length === 0) {
      res.status(400).json({ success: false, message: 'name and values[] are required' });
      return;
    }
    const variation = await createVariationService({ name, values });
    res.status(201).json({ success: true, data: variation });
  } catch (err: any) {
    const status = err.message === 'Variation already exists' ? 409 : 500;
    res.status(status).json({ success: false, message: err.message });
  }
}

export async function listVariations(req: Request, res: Response) {
  try {
    const variations = await listVariationsService();
    res.json({ success: true, data: variations });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
}

export async function getVariation(req: Request, res: Response) {
  try {
    const variation = await getVariationService(String(req.params.id));
    res.json({ success: true, data: variation });
  } catch (err: any) {
    res.status(404).json({ success: false, message: err.message });
  }
}

export async function updateVariation(req: Request, res: Response) {
  try {
    const variation = await updateVariationService(String(req.params.id), req.body);
    res.json({ success: true, data: variation });
  } catch (err: any) {
    const status = err.message === 'Variation already exists' ? 409 : 500;
    res.status(status).json({ success: false, message: err.message });
  }
}

export async function deleteVariation(req: Request, res: Response) {
  try {
    const variation = await deleteVariationService(String(req.params.id));
    res.json({ success: true, data: variation });
  } catch (err: any) {
    const status = err.message === 'Variation not found' ? 404 : 500;
    res.status(status).json({ success: false, message: err.message });
  }
}