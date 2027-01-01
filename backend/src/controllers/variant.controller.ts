import { Request, Response } from 'express';
import {
  generateVariantsService,
  listVariantsService,
  updateVariantService,
  adjustVariantStockService,
  createVariantService,
  deleteVariantService
} from '../services/variant.service';

// POST /products/:id/variants/generate
export async function generateVariants(req: Request, res: Response) {
  try {
    const { variationIds, purchasePrice, sellingPrice } = req.body;
    const productId = String(req.params.id);

    if (!Array.isArray(variationIds) || variationIds.length === 0) {
      res.status(400).json({ success: false, message: 'variationIds[] required' });
      return;
    }

    // Get product sku for variant sku generation
    const { PrismaClient } = await import('@prisma/client');
    const prisma = new PrismaClient();
    const product = await prisma.product.findUnique({ where: { id: productId } });
    if (!product) {
      res.status(404).json({ success: false, message: 'Product not found' });
      return;
    }

    const variants = await generateVariantsService({
      productId,
      baseSku:       product.sku,
      purchasePrice: Number(purchasePrice ?? product.purchasePrice),
      sellingPrice:  Number(sellingPrice  ?? product.sellingPrice),
      variationIds,
    });

    res.status(201).json({ success: true, data: variants });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// GET /products/:id/variants
export async function listVariants(req: Request, res: Response) {
  try {
    const variants = await listVariantsService(String(req.params.id));
    res.json({ success: true, data: variants });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// PATCH /variants/:id
export async function updateVariant(req: Request, res: Response) {
  try {
    const variant = await updateVariantService(String(req.params.id), req.body);
    res.json({ success: true, data: variant });
  } catch (err: any) {
    const status = err.message === 'Variant not found' ? 404
      : err.message === 'SKU already exists' ? 409 : 500;
    res.status(status).json({ success: false, message: err.message });
  }
}

// PATCH /variants/:id/stock
export async function adjustVariantStock(req: Request, res: Response) {
  try {
    const { stock } = req.body;
    if (stock == null || isNaN(Number(stock))) {
      res.status(400).json({ success: false, message: 'stock is required' });
      return;
    }
    const variant = await adjustVariantStockService(String(req.params.id), Number(stock));
    res.json({ success: true, data: variant });
  } catch (err: any) {
    const status = err.message === 'Variant not found' ? 404 : 500;
    res.status(status).json({ success: false, message: err.message });
  }
}
// POST /products/:id/variants
export async function createVariant(req: Request, res: Response) {
  try {
    const { sku, variantName, purchasePrice, sellingPrice, stock, attributes } = req.body;

    if (!sku || !Array.isArray(attributes) || attributes.length === 0) {
      res.status(400).json({ success: false, message: 'sku and attributes[] are required' });
      return;
    }

    const variant = await createVariantService({
      productId:     String(req.params.id),
      sku,
      variantName:   variantName ?? '',
      purchasePrice: Number(purchasePrice),
      sellingPrice:  Number(sellingPrice),
      stock:         Number(stock ?? 0),
      attributes,
    });

    res.status(201).json({ success: true, data: variant });
  } catch (err: any) {
    const status =
      err.message === 'Product not found'   ? 404 :
      err.message === 'SKU already exists'  ? 409 : 500;
    res.status(status).json({ success: false, message: err.message });
  }
}

// DELETE /variants/:id
export async function deleteVariant(req: Request, res: Response) {
  try {
    await deleteVariantService(String(req.params.id));
    res.json({ success: true });
  } catch (err: any) {
    const status = err.message === 'Variant not found' ? 404 : 500;
    res.status(status).json({ success: false, message: err.message });
  }
}