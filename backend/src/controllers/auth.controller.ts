import { Request, Response } from 'express';
import {
  loginService,
  refreshService,
  logoutService,
  getMeService,
} from '../services/auth.service';
import { verifyRefreshToken } from '../utils/jwt';
import { AuthRequest } from '../middlewares/auth.middleware';

// How long the refresh token cookie lives in the browser (30 days)
const REFRESH_MAX_AGE = 30 * 24 * 60 * 60; // seconds
// Access token cookie — match whatever your JWT expiry is (e.g. 15 min)
// We set it slightly shorter so the browser sends it during the refresh window
const ACCESS_MAX_AGE  = 7 * 24 * 60 * 60; // 7 days in seconds

// Treat the request as secure when it arrives over HTTPS.
// Render's proxy sets x-forwarded-proto, so this works even if NODE_ENV is unset.
function isSecureRequest(req: Request): boolean {
  return req.secure || req.headers['x-forwarded-proto'] === 'https';
}

function setAuthCookies(req: Request, res: Response, accessToken: string, refreshToken: string) {
  const secure = isSecureRequest(req);
  const sameSite = secure ? 'none' : 'lax'; // 'none' required for cross-origin HTTPS

  res.cookie('access_token', accessToken, {
    httpOnly: true,
    secure,
    sameSite,
    path:     '/',
    maxAge:   ACCESS_MAX_AGE * 1000, // ms
  });

  res.cookie('refresh_token', refreshToken, {
    httpOnly: true,
    secure,
    sameSite,
    path:     '/',                        // not /auth/refresh
    maxAge:   REFRESH_MAX_AGE * 1000, // ms — 30 days
  });
}

function clearAuthCookies(req: Request, res: Response) {
  const secure = isSecureRequest(req);
  const opts = { path: '/', sameSite: secure ? 'none' : 'lax', secure } as const;
  res.clearCookie('access_token',  opts);
  res.clearCookie('refresh_token', opts);
}

// ── POST /auth/login ──────────────────────────────────────────────────────────

export async function login(req: Request, res: Response) {
  try {
    const { email, password } = req.body;
    const result = await loginService(email, password);

    setAuthCookies(req, res, result.accessToken, result.refreshToken);

    res.json({ success: true, data: { user: result.user } });
  } catch (err: any) {
    res.status(401).json({ success: false, message: err.message });
  }
}

// ── POST /auth/refresh ────────────────────────────────────────────────────────

export async function refresh(req: Request, res: Response) {
  try {
    const token = req.cookies?.refresh_token;
    if (!token) {
      res.status(401).json({ success: false, message: 'No refresh token' });
      return;
    }

    const result = await refreshService(token);

    setAuthCookies(req, res, result.accessToken, result.refreshToken);

    res.json({ success: true });
  } catch (err: any) {
    clearAuthCookies(req, res);
    res.status(401).json({ success: false, message: err.message });
  }
}

// ── POST /auth/logout ─────────────────────────────────────────────────────────

export async function logout(req: Request, res: Response) {
  try {
    const token = req.cookies?.refresh_token;
    if (token) {
      const payload = verifyRefreshToken(token);
      await logoutService(payload.tokenId);
    }
  } catch {
    // Token invalid — clear cookies anyway
  }

  clearAuthCookies(req, res);
  res.json({ success: true });
}

// ── GET /auth/me ──────────────────────────────────────────────────────────────

export async function me(req: Request, res: Response) {
  try {
    const userId = (req as AuthRequest).user.sub;
    const user   = await getMeService(userId);
    res.json({ success: true, data: user });
  } catch (err: any) {
    res.status(404).json({ success: false, message: err.message });
  }
}