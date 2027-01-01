import { PrismaClient, RoleColor, UserStatus } from '@prisma/client';

const prisma = new PrismaClient();

const ROLE_SELECT = {
  id:          true,
  name:        true,
  description: true,
  color:       true,
  status:      true,
  createdAt:   true,
  updatedAt:   true,
  permissions: {
    select: {
      permission: { select: { id: true, name: true, label: true } },
    },
  },
  _count: { select: { users: true } },
};

// ── List all roles ─────────────────────────────────────────────────────────────

export async function listRolesService() {
  const roles = await prisma.role.findMany({
    orderBy: { createdAt: 'asc' },
    select:  ROLE_SELECT,
  });

  return roles.map(flattenRole);
}

// ── Get single role ────────────────────────────────────────────────────────────

export async function getRoleService(id: string) {
  const role = await prisma.role.findUnique({ where: { id }, select: ROLE_SELECT });
  if (!role) throw new Error('Role not found');
  return flattenRole(role);
}

// ── Create role ────────────────────────────────────────────────────────────────

export async function createRoleService(data: {
  name:          string;
  description?:  string;
  color?:        RoleColor;
  status?:       UserStatus;
  permissions?:  string[];   // permission name strings e.g. ['view_dashboard']
}) {
  const existing = await prisma.role.findUnique({ where: { name: data.name } });
  if (existing) throw new Error('A role with this name already exists');

  // Resolve permission IDs from names
  const permissionIds = await resolvePermissionIds(data.permissions ?? []);

  const role = await prisma.role.create({
    data: {
      name:        data.name,
      description: data.description,
      color:       data.color   ?? 'GRAY',
      status:      data.status  ?? 'ACTIVE',
      permissions: {
        create: permissionIds.map(permissionId => ({ permissionId })),
      },
    },
    select: ROLE_SELECT,
  });

  return flattenRole(role);
}

// ── Update role ────────────────────────────────────────────────────────────────

export async function updateRoleService(
  id:   string,
  data: Partial<{
    name:         string;
    description:  string;
    color:        RoleColor;
    status:       UserStatus;
    permissions:  string[];
  }>
) {
  const existing = await prisma.role.findUnique({ where: { id } });
  if (!existing) throw new Error('Role not found');

  if (data.name && data.name !== existing.name) {
    const duplicate = await prisma.role.findUnique({ where: { name: data.name } });
    if (duplicate) throw new Error('A role with this name already exists');
  }

  // Handle permissions update: delete old, insert new
  if (data.permissions !== undefined) {
    const permissionIds = await resolvePermissionIds(data.permissions);

    await prisma.rolePermission.deleteMany({ where: { roleId: id } });

    await prisma.rolePermission.createMany({
      data: permissionIds.map(permissionId => ({ roleId: id, permissionId })),
    });
  }

  const role = await prisma.role.update({
    where: { id },
    data: {
      ...(data.name        !== undefined && { name:        data.name        }),
      ...(data.description !== undefined && { description: data.description }),
      ...(data.color       !== undefined && { color:       data.color       }),
      ...(data.status      !== undefined && { status:      data.status      }),
    },
    select: ROLE_SELECT,
  });

  return flattenRole(role);
}

// ── Delete role ────────────────────────────────────────────────────────────────

export async function deleteRoleService(id: string) {
  const role = await prisma.role.findUnique({
    where:  { id },
    select: { id: true, name: true, _count: { select: { users: true } } },
  });
  if (!role) throw new Error('Role not found');

  if (role._count.users > 0) {
    throw new Error(
      `Cannot delete: ${role._count.users} user(s) are assigned this role. Reassign them first.`
    );
  }

  await prisma.role.delete({ where: { id } });
  return { id };
}

// ── Toggle status ─────────────────────────────────────────────────────────────

export async function toggleRoleStatusService(id: string) {
  const role = await prisma.role.findUnique({ where: { id }, select: { status: true } });
  if (!role) throw new Error('Role not found');

  const updated = await prisma.role.update({
    where: { id },
    data:  { status: role.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE' },
    select: ROLE_SELECT,
  });

  return flattenRole(updated);
}

// ── Helpers ───────────────────────────────────────────────────────────────────

async function resolvePermissionIds(permissionNames: string[]): Promise<string[]> {
  if (!permissionNames.length) return [];

  const permissions = await prisma.permission.findMany({
    where: { name: { in: permissionNames } },
    select: { id: true },
  });

  return permissions.map(p => p.id);
}

function flattenRole(role: any) {
  return {
    id:          role.id,
    name:        role.name,
    description: role.description,
    color:       role.color,
    status:      role.status,
    userCount:   role._count?.users ?? 0,
    permissions: (role.permissions ?? []).map((rp: any) => rp.permission),
    createdAt:   role.createdAt,
    updatedAt:   role.updatedAt,
  };
}