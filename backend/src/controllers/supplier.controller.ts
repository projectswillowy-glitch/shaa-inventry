import { Request, Response } from 'express';
import {
  createSupplierService,
  listSuppliersService,
  getSupplierService,
  updateSupplierService,
  deleteSupplierService,
  listSuppliersForDropdownService,
} from '../services/supplier.service';

export async function createSupplier(req: Request, res: Response) {
  try {
    const supplier = await createSupplierService(req.body);
    res.status(201).json({ success: true, data: supplier });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
}

export async function listSuppliers(req: Request, res: Response) {
  try {
    const result = await listSuppliersService();
    res.json({ success: true, data: result });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
}

export async function getSupplier(req: Request, res: Response) {
  try {
    const supplier = await getSupplierService(String(req.params.id));
    res.json({ success: true, data: supplier });
  } catch (err: any) {
    const status = err.message === 'Supplier not found' ? 404 : 500;
    res.status(status).json({ success: false, message: err.message });
  }
}

export async function updateSupplier(req: Request, res: Response) {
  try {
    const supplier = await updateSupplierService(String(req.params.id), req.body);
    res.json({ success: true, data: supplier });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
}

export async function deleteSupplier(req: Request, res: Response) {
  try {
    const supplier = await deleteSupplierService(String(req.params.id));
    res.json({ success: true, data: supplier });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
}

export async function listSuppliersDropdown(req: Request, res: Response) {
  try {
    const suppliers = await listSuppliersForDropdownService();
    res.json({ success: true, data: suppliers });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
}