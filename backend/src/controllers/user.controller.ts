import { Request, Response } from 'express';
import {
  createUserService,
  listUsersService,
  getUserService,
  updateUserService,
  deactivateUserService,
} from '../services/user.service';

// ── POST /users ───────────────────────────────────────────────────────────────

export async function createUser(req: Request, res: Response) {
  try {
    const { name, email, password, roleId, branchId, phone, status } = req.body;

    if (!name || !email || !password || !roleId || !branchId) {
      res.status(400).json({ success: false, message: 'name, email, password, roleId, branchId are required' });
      return;
    }

    const user = await createUserService({ name, email, password, roleId, branchId, phone, status });
    res.status(201).json({ success: true, data: user });
  } catch (err: any) {
    const status = err.message === 'Email already in use' ? 409 : 500;
    res.status(status).json({ success: false, message: err.message });
  }
}

// ── GET /users ────────────────────────────────────────────────────────────────

export async function listUsers(req: Request, res: Response) {
  try {
    const skip     = parseInt(req.query.skip as string)  || 0;
    const take     = parseInt(req.query.take as string)  || 50;
    const branchId = req.query.branchId as string | undefined;
    const status   = req.query.status   as 'ACTIVE' | 'INACTIVE' | undefined;

    const result = await listUsersService({ skip, take, branchId, status });
    res.json({ success: true, data: result.users, total: result.total });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// ── GET /users/:id ────────────────────────────────────────────────────────────

export async function getUser(req: Request, res: Response) {
  try {
    const user = await getUserService(String(req.params.id));
    res.json({ success: true, data: user });
  } catch (err: any) {
    res.status(404).json({ success: false, message: err.message });
  }
}

// ── PATCH /users/:id ──────────────────────────────────────────────────────────

export async function updateUser(req: Request, res: Response) {
  try {
    const user = await updateUserService(String(req.params.id), req.body);
    res.json({ success: true, data: user });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// ── DELETE /users/:id (soft — sets status INACTIVE) ──────────────────────────

export async function deleteUser(req: Request, res: Response) {
  try {
    const user = await deactivateUserService(String(req.params.id));
    res.json({ success: true, message: 'User deactivated', data: user });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
}