// src/controllers/customer.controller.ts
import { Request, Response } from 'express';
import {
  createCustomerService,
  listCustomersService,
  getCustomerDropdownService,
  getCustomerService,
  updateCustomerService,
  deleteCustomerService,
} from '../services/customer.service';

function classifyError(msg: string): number {
  if (msg.includes('not found'))       return 404;
  if (msg.includes('already exists') ||
      msg.includes('Cannot delete') ||
      msg.includes('required'))        return 400;
  return 500;
}

export async function createCustomer(req: Request, res: Response) {
  try {
    const { name, email, phone, branchId } = req.body;
    if (!name || !branchId) {
      res.status(400).json({ success: false, message: 'name and branchId are required' });
      return;
    }
    const customer = await createCustomerService({ name, email, phone, branchId });
    res.status(201).json({ success: true, data: customer });
  } catch (err: any) {
    res.status(classifyError(err.message)).json({ success: false, message: err.message });
  }
}

export async function listCustomers(req: Request, res: Response) {
  try {
    const page     = parseInt(req.query.page  as string) || 1;
    const limit    = parseInt(req.query.limit as string) || 50;
    const search   = req.query.search   as string | undefined;
    const branchId = req.query.branchId as string | undefined;
    const result   = await listCustomersService({ page, limit, search, branchId });
    res.json({ success: true, ...result });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
}

export async function getCustomerDropdown(req: Request, res: Response) {
  try {
    const branchId = req.query.branchId as string | undefined;
    const data     = await getCustomerDropdownService(branchId);
    res.json({ success: true, data });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
}

export async function getCustomer(req: Request, res: Response) {
  try {
    const result = await getCustomerService(String(req.params.id));
    res.json({ success: true, data: result });
  } catch (err: any) {
    res.status(classifyError(err.message)).json({ success: false, message: err.message });
  }
}

export async function updateCustomer(req: Request, res: Response) {
  try {
    const { name, email, phone, branchId } = req.body;
    const customer = await updateCustomerService(String(req.params.id), { name, email, phone, branchId });
    res.json({ success: true, data: customer });
  } catch (err: any) {
    res.status(classifyError(err.message)).json({ success: false, message: err.message });
  }
}

export async function deleteCustomer(req: Request, res: Response) {
  try {
    const customer = await deleteCustomerService(String(req.params.id));
    res.json({ success: true, data: customer });
  } catch (err: any) {
    res.status(classifyError(err.message)).json({ success: false, message: err.message });
  }
}