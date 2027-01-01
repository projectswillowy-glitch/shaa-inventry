import jwt, { SignOptions } from 'jsonwebtoken';

const ACCESS_SECRET  = process.env.JWT_ACCESS_SECRET!;
const REFRESH_SECRET = process.env.JWT_REFRESH_SECRET!;

export interface AccessTokenPayload {
  sub:         string;   // user id
  email:       string;
  role:        string;   // role name  e.g. "admin"
  branchId:    string;
  name:        string;

  permissions: string[];
}

export interface RefreshTokenPayload {
  sub:     string;   // user id
  tokenId: string;   // matches RefreshToken.id in DB (for rotation / revocation)
}

// ── Access Token (7 days) ─────────────────────────────────────────────────────

export function signAccessToken(payload: AccessTokenPayload): string {
  return jwt.sign(payload, ACCESS_SECRET, { expiresIn: '7d' });
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  return jwt.verify(token, ACCESS_SECRET) as AccessTokenPayload;
}

// ── Refresh Token (30 days) ───────────────────────────────────────────────────

export function signRefreshToken(payload: RefreshTokenPayload): string {
  return jwt.sign(payload, REFRESH_SECRET, { expiresIn: '30d' });
}

export function verifyRefreshToken(token: string): RefreshTokenPayload {
  return jwt.verify(token, REFRESH_SECRET) as RefreshTokenPayload;
}
