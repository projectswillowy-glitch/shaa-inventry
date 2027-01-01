// src/controllers/product.controller.ts
import { Request, Response } from 'express';
import {
  createProductService,
  listProductsService,
  getProductService,
  updateProductService,
  deleteProductService,
  getProductDropdownService,
  RESERVED_BARCODE_SKU_MESSAGE,
} from '../services/product.service';

// ── POST /products ─────────────────────────────────────────────────────────────

export async function createProduct(req: Request, res: Response) {
  try {
    const {
      productName, sku, description, unit, stock,
      purchasePrice, sellingPrice, brandId, subBrandId,
      branchId, variationIds, hsl, categoryId,
    } = req.body;

    if (!productName || !sku || !unit || !brandId || !branchId || purchasePrice == null || sellingPrice == null) {
      res.status(400).json({
        success: false,
        message: 'productName, sku, unit, brandId, branchId, purchasePrice, sellingPrice are required',
      });
      return;
    }

    const product = await createProductService({
      productName, sku, description, unit,
      stock:         Number(stock ?? 0),
      purchasePrice: Number(purchasePrice),
      sellingPrice:  Number(sellingPrice),
      hsl,
        categoryId,   

      brandId, subBrandId, branchId,
      variationIds,
    });

    res.status(201).json({ success: true, data: product });
  } catch (err: any) {
    const status = err.message === 'SKU already exists' ? 409
      : err.message === RESERVED_BARCODE_SKU_MESSAGE ? 400 : 500;
    res.status(status).json({ success: false, message: err.message });
  }
}

// ── GET /products ──────────────────────────────────────────────────────────────

export async function listProducts(req: Request, res: Response) {
  try {
    const skip      = parseInt(req.query.skip  as string) || 0;
    const take      = parseInt(req.query.take  as string) || 10;
    const page      = parseInt(req.query.page  as string) || 1;
    const limit     = parseInt(req.query.limit as string) || 10;
    const branchId  = req.query.branchId  as string | undefined;
    const brandId   = req.query.brandId   as string | undefined;
    const subBrandId = req.query.subBrandId as string | undefined;
    const search    = req.query.search    as string | undefined;

    // Support both skip/take and page/limit
    const effectiveSkip = req.query.skip ? skip : (page - 1) * limit;
    const effectiveTake = req.query.skip ? take : limit;

    const result = await listProductsService({
      skip: effectiveSkip,
      take: effectiveTake,
      branchId, brandId, subBrandId, search,
    });

    const totalPages   = Math.ceil(result.total / effectiveTake);
    const currentPage  = req.query.skip ? Math.floor(effectiveSkip / effectiveTake) + 1 : page;

    res.json({
      success: true,
      data: {
        products: result.products,
        metadata: {
          totalCount:  result.total,
          totalPages,
          currentPage,
          hasNextPage: currentPage < totalPages,
          hasPrevPage: currentPage > 1,
        },
        totals: { stock: result.totalStock },
      },
    });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// ── GET /products/dropdown ─────────────────────────────────────────────────────

export async function getProductDropdown(req: Request, res: Response) {
  try {
    const branchId = req.query.branchId as string | undefined;
    const products = await getProductDropdownService(branchId, req.query.scope === 'pos');
    res.json({ success: true, data: products });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// ── GET /products/:id ──────────────────────────────────────────────────────────

export async function getProduct(req: Request, res: Response) {
  try {
    const product = await getProductService(String(req.params.id));
    res.json({ success: true, data: product });
  } catch (err: any) {
    res.status(404).json({ success: false, message: err.message });
  }
}

// ── PATCH /products/:id ────────────────────────────────────────────────────────

export async function updateProduct(req: Request, res: Response) {
  try {
    const product = await updateProductService(String(req.params.id), req.body);
    res.json({ success: true, data: product });
  } catch (err: any) {
    const status = err.message === 'SKU already exists' ? 409
      : err.message === RESERVED_BARCODE_SKU_MESSAGE ? 400 : 500;
    res.status(status).json({ success: false, message: err.message });
  }
}

// ── DELETE /products/:id ───────────────────────────────────────────────────────

export async function deleteProduct(req: Request, res: Response) {
  try {
    const product = await deleteProductService(String(req.params.id));
    res.json({ success: true, data: product });
  } catch (err: any) {
    const status = err.message === 'Product not found' ? 404 : 500;
    res.status(status).json({ success: false, message: err.message });
  }
}
