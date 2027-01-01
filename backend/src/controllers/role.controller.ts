import { Request, Response } from 'express';
import {
  listRolesService,
  getRoleService,
  createRoleService,
  updateRoleService,
  deleteRoleService,
  toggleRoleStatusService,
} from '../services/role-service';

// ── GET /roles ────────────────────────────────────────────────────────────────

export async function listRoles(req: Request, res: Response) {
  try {
    const roles = await listRolesService();
    res.json({ success: true, data: roles });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// ── GET /roles/:id ────────────────────────────────────────────────────────────

export async function getRole(req: Request, res: Response) {
  try {
    const role = await getRoleService(String(req.params.id));
    res.json({ success: true, data: role });
  } catch (err: any) {
    const status = err.message === 'Role not found' ? 404 : 500;
    res.status(status).json({ success: false, message: err.message });
  }
}

// ── POST /roles ───────────────────────────────────────────────────────────────

export async function createRole(req: Request, res: Response) {
  try {
    const { name, description, color, status, permissions } = req.body;

    if (!name?.trim()) {
      res.status(400).json({ success: false, message: 'Role name is required' });
      return;
    }

    const role = await createRoleService({ name: name.trim(), description, color, status, permissions });
    res.status(201).json({ success: true, data: role });
  } catch (err: any) {
    const status = err.message.includes('already exists') ? 409 : 500;
    res.status(status).json({ success: false, message: err.message });
  }
}

// ── PATCH /roles/:id ──────────────────────────────────────────────────────────

export async function updateRole(req: Request, res: Response) {
  try {
    const role = await updateRoleService(String(req.params.id), req.body);
    res.json({ success: true, data: role });
  } catch (err: any) {
    const status =
      err.message === 'Role not found'           ? 404 :
      err.message.includes('already exists')     ? 409 : 500;
    res.status(status).json({ success: false, message: err.message });
  }
}

// ── DELETE /roles/:id ─────────────────────────────────────────────────────────

export async function deleteRole(req: Request, res: Response) {
  try {
    const result = await deleteRoleService(String(req.params.id));
    res.json({ success: true, data: result });
  } catch (err: any) {
    const status =
      err.message === 'Role not found'    ? 404 :
      err.message.includes('Cannot delete') ? 409 : 500;
    res.status(status).json({ success: false, message: err.message });
  }
}

// ── PATCH /roles/:id/toggle-status ────────────────────────────────────────────

export async function toggleRoleStatus(req: Request, res: Response) {
  try {
    const role = await toggleRoleStatusService(String(req.params.id));
    res.json({ success: true, data: role });
  } catch (err: any) {
    const status = err.message === 'Role not found' ? 404 : 500;
    res.status(status).json({ success: false, message: err.message });
  }
}