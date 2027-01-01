import { PrismaClient, UserStatus } from '@prisma/client';
import { hashPassword } from '../utils/bcrypt';

const prisma = new PrismaClient();

const USER_SELECT = {
  id:        true,
  name:      true,
  email:     true,
  phone:     true,
  status:    true,
  createdAt: true,
  updatedAt: true,
  role:      { select: { id: true, name: true, color: true } },
  branch:    { select: { id: true, name: true } },
};

// ── Create user (admin only) ──────────────────────────────────────────────────

export async function createUserService(data: {
  name:     string;
  email:    string;
  password: string;
  roleId:   string;
  branchId: string;
  phone?:   string;
  status?:  UserStatus;
}) {
  const exists = await prisma.user.findUnique({ where: { email: data.email } });
  if (exists) throw new Error('Email already in use');

  const passwordHash = await hashPassword(data.password);

  const user = await prisma.user.create({
    data: {
      name:         data.name,
      email:        data.email,
      passwordHash,
      phone:        data.phone,
      roleId:       data.roleId,
      branchId:     data.branchId,
      status:       data.status ?? 'ACTIVE',
    },
    select: USER_SELECT,
  });

  return user;
}

// ── List users ────────────────────────────────────────────────────────────────

export async function listUsersService(params: {
  skip?:     number;
  take?:     number;
  branchId?: string;
  status?:   UserStatus;
}) {
  const where = {
    ...(params.branchId && { branchId: params.branchId }),
    ...(params.status   && { status:   params.status   }),
  };

  const [users, total] = await Promise.all([
    prisma.user.findMany({
      where,
      skip:    params.skip  ?? 0,
      take:    params.take  ?? 50,
      orderBy: { createdAt: 'desc' },
      select:  USER_SELECT,
    }),
    prisma.user.count({ where }),
  ]);

  return { users, total };
}

// ── Get single user ───────────────────────────────────────────────────────────

export async function getUserService(id: string) {
  const user = await prisma.user.findUnique({ where: { id }, select: USER_SELECT });
  if (!user) throw new Error('User not found');
  return user;
}

// ── Update user ───────────────────────────────────────────────────────────────

export async function updateUserService(
  id:   string,
  data: Partial<{
    name:     string;
    email:    string;
    password: string;
    roleId:   string;
    branchId: string;
    phone:    string;
    status:   UserStatus;
  }>
) {
  const updateData: Record<string, unknown> = { ...data };

  if (data.password) {
    updateData.passwordHash = await hashPassword(data.password);
    delete updateData.password;
  }

  return prisma.user.update({
    where:  { id },
    data:   updateData,
    select: USER_SELECT,
  });
}

// ── Soft delete (deactivate) ──────────────────────────────────────────────────

export async function deactivateUserService(id: string) {
  return prisma.user.update({
    where:  { id },
    data:   { status: 'INACTIVE' },
    select: USER_SELECT,
  });
}