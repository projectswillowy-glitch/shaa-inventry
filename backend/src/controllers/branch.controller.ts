import { Request, Response } from 'express';
import {
  listBranchesService,
  getBranchService,
  createBranchService,
  updateBranchService,
  deleteBranchService,
  branchDropdownService,
} from '../services/branch.service';

// ── GET /branches ─────────────────────────────────────────────────────────────

export async function listBranches(req: Request, res: Response) {
  try {
    const branches = await listBranchesService();
    res.json({ success: true, data: branches });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// ── GET /branches/dropdown ────────────────────────────────────────────────────

export async function branchDropdown(req: Request, res: Response) {
  try {
    const branches = await branchDropdownService();
    res.json({ success: true, data: branches });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// ── GET /branches/:id ─────────────────────────────────────────────────────────

export async function getBranch(req: Request, res: Response) {
  try {
    const branch = await getBranchService(String(req.params.id));
    res.json({ success: true, data: branch });
  } catch (err: any) {
    const status = err.message === 'Branch not found' ? 404 : 500;
    res.status(status).json({ success: false, message: err.message });
  }
}

// ── POST /branches ────────────────────────────────────────────────────────────

export async function createBranch(req: Request, res: Response) {
  try {
    const { name, phone, email, address } = req.body;

    if (!name?.trim()) {
      res.status(400).json({ success: false, message: 'Branch name is required' });
      return;
    }

    const branch = await createBranchService({ name: name.trim(), phone, email, address });
    res.status(201).json({ success: true, data: branch });
  } catch (err: any) {
    const status = err.message.includes('already exists') ? 409 : 500;
    res.status(status).json({ success: false, message: err.message });
  }
}

// ── PATCH /branches/:id ───────────────────────────────────────────────────────

export async function updateBranch(req: Request, res: Response) {
  try {
    const { name, phone, email, address } = req.body;
    const branch = await updateBranchService(String(req.params.id), { name, phone, email, address });
    res.json({ success: true, data: branch });
  } catch (err: any) {
    const status =
      err.message === 'Branch not found'        ? 404 :
      err.message.includes('already exists')    ? 409 : 500;
    res.status(status).json({ success: false, message: err.message });
  }
}

// ── DELETE /branches/:id ──────────────────────────────────────────────────────

export async function deleteBranch(req: Request, res: Response) {
  try {
    const result = await deleteBranchService(String(req.params.id));
    res.json({ success: true, data: result });
  } catch (err: any) {
    const status =
      err.message === 'Branch not found'      ? 404 :
      err.message.includes('Cannot delete')   ? 409 : 500;
    res.status(status).json({ success: false, message: err.message });
  }
}