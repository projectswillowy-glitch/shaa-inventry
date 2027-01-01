import { PrismaClient } from '@prisma/client';
import crypto from 'crypto';
import { verifyPassword } from '../utils/bcrypt';
import {
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
  AccessTokenPayload,
} from '../utils/jwt';
import { getPermissionsForRole } from '../constants/permissions';

const prisma = new PrismaClient();

const USER_AUTH_INCLUDE = {
  role: {
    include: {
      permissions: {
        include: {
          permission: true,
        },
      },
    },
  },
  branch: true,
};

function extractRolePermissions(role: {
  name: string;
  permissions?: Array<{ permission?: { name: string } | null }>;
}): string[] {
  const dbPermissions =
    role.permissions
      ?.map((rp) => rp.permission?.name)
      .filter((name): name is string => Boolean(name)) ?? [];

  return dbPermissions.length > 0
    ? dbPermissions
    : getPermissionsForRole(role.name);
}

// ── Login ─────────────────────────────────────────────────────────────────────

export async function loginService(email: string, password: string) {
  const user = await prisma.user.findUnique({
    where: { email },
    include: USER_AUTH_INCLUDE,
  });

  if (!user || user.status !== 'ACTIVE') {
    throw new Error('Invalid credentials');
  }

  const passwordMatch = await verifyPassword(password, user.passwordHash);
  if (!passwordMatch) {
    throw new Error('Invalid credentials');
  }

  const permissions = extractRolePermissions(user.role);

  const accessPayload: AccessTokenPayload = {
    sub: user.id,
    email: user.email,
    role: user.role.name,
    branchId: user.branchId,
    name: user.name,
    permissions,
  };

  const accessToken = signAccessToken(accessPayload);

  // Store a hashed copy of the raw random token (NOT the signed JWT)
  const rawRefreshToken = crypto.randomBytes(64).toString('hex');
  const tokenId = crypto.randomUUID();
  const hashedToken = crypto
    .createHash('sha256')
    .update(rawRefreshToken)   // hash the raw random bytes
    .digest('hex');

  await prisma.refreshToken.create({
    data: {
      id: tokenId,
      userId: user.id,
      tokenHash: hashedToken,
      expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days
    },
  });

  // Sign a JWT that carries tokenId — this is what goes in the cookie
  const refreshToken = signRefreshToken({ sub: user.id, tokenId });

  return {
    accessToken,
    refreshToken,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role.name,
      branchId: user.branchId,
      branch: user.branch.name,
      status: user.status,
      permissions,
    },
  };
}

// ── Refresh ───────────────────────────────────────────────────────────────────

export async function refreshService(incomingRefreshToken: string) {
  let payload;
  try {
    payload = verifyRefreshToken(incomingRefreshToken);
  } catch {
    throw new Error('Invalid or expired refresh token');
  }

  const stored = await prisma.refreshToken.findUnique({
    where: { id: payload.tokenId },
    include: { user: { include: USER_AUTH_INCLUDE } },
  });

  if (!stored || stored.revoked || stored.expiresAt < new Date()) {
    throw new Error('Refresh token revoked or expired');
  }

  // Rotate: revoke old token, issue new pair
  await prisma.refreshToken.update({
    where: { id: payload.tokenId },
    data: { revoked: true },
  });

  const user = stored.user;
  const permissions = extractRolePermissions(user.role);

  const accessPayload: AccessTokenPayload = {
    sub: user.id,
    email: user.email,
    role: user.role.name,
    branchId: user.branchId,
    name: user.name,
    permissions,
  };

  const newAccessToken = signAccessToken(accessPayload);

  const newRaw = crypto.randomBytes(64).toString('hex');
  const newId = crypto.randomUUID();
  const newHash = crypto.createHash('sha256').update(newRaw).digest('hex');

  await prisma.refreshToken.create({
    data: {
      id: newId,
      userId: user.id,
      tokenHash: newHash,
      expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days
    },
  });

  const newRefreshToken = signRefreshToken({ sub: user.id, tokenId: newId });

  return { accessToken: newAccessToken, refreshToken: newRefreshToken };
}

// ── Logout ────────────────────────────────────────────────────────────────────

export async function logoutService(tokenId: string) {
  await prisma.refreshToken.updateMany({
    where: { id: tokenId, revoked: false },
    data: { revoked: true },
  });
}

// ── Get current user ──────────────────────────────────────────────────────────

export async function getMeService(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: USER_AUTH_INCLUDE,
  });

  if (!user || user.status !== 'ACTIVE') throw new Error('User not found');

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role.name,
    branchId: user.branchId,
    branch: user.branch.name,
    status: user.status,
    permissions: extractRolePermissions(user.role),
    createdAt: user.createdAt,
  };
}