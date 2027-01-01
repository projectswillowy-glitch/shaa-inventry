 import { Request, Response, NextFunction } from 'express';
import { verifyAccessToken, AccessTokenPayload } from '../utils/jwt';

// Define and export AuthRequest here — import it from this file wherever needed
export interface AuthRequest extends Request {
  user: AccessTokenPayload;
}

// ── Verify JWT ────────────────────────────────────────────────────────────────


export function authMiddleware(req: Request, res: Response, next: NextFunction) {
  const token =
    req.cookies?.access_token ??
    req.headers.authorization?.replace('Bearer ', '');

  if (!token) {
    res.status(401).json({ success: false, message: 'Authentication required' });
    return;
  }

  try {
    const payload = verifyAccessToken(token);
    (req as AuthRequest).user = payload;
    next();
  } catch {
    res.status(401).json({ success: false, message: 'Token invalid or expired' });
  }
}

// ── Require one of the given roles ───────────────────────────────────────────

export function requireRole(...roles: string[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    const user = (req as AuthRequest).user;
    if (!user || !user.role || !roles.includes(user.role)) {
      res.status(403).json({ success: false, message: 'Insufficient role' });
      return;
    }
    next();
  };
}

// ── Require a specific permission ─────────────────────────────────────────────

export function requirePermission(permission: string) {
  return (req: Request, res: Response, next: NextFunction) => {
    const user = (req as AuthRequest).user;
    if (!user || !Array.isArray(user.permissions) || !user.permissions.includes(permission)) {
      res.status(403).json({ success: false, message: `Missing permission: ${permission}` });
      return;
    }
    next();
  };
}