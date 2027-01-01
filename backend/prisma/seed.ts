// prisma/seed.ts
// Run once: npx ts-node prisma/seed.ts
// Seeds: Roles + Permissions from ROLE_PERMISSIONS map + one admin user

import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { PERMISSIONS, ROLE_PERMISSIONS } from '../src/constants/permissions';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding roles and permissions...');

  // ── 1. Upsert all permissions ────────────────────────────────────────────────
  const permissionRecords = await Promise.all(
    Object.values(PERMISSIONS).map((name) =>
      prisma.permission.upsert({
        where:  { name },
        update: {},
        create: { name, label: name.replace(/_/g, ' ') },
      })
    )
  );

  const permissionMap = Object.fromEntries(permissionRecords.map((p) => [p.name, p.id]));
  console.log(`✅ ${permissionRecords.length} permissions upserted`);

  // ── 2. Upsert roles + attach permissions ─────────────────────────────────────
  for (const [roleName, perms] of Object.entries(ROLE_PERMISSIONS)) {
    const role = await prisma.role.upsert({
      where:  { name: roleName },
      update: {},
      create: {
        name:        roleName,
        description: `${roleName.replace(/_/g, ' ')} role`,
        color:       'GRAY',
        status:      'ACTIVE',
      },
    });

    // Attach permissions (upsert each junction row)
    await Promise.all(
      perms.map((permName) =>
        prisma.rolePermission.upsert({
          where:  { roleId_permissionId: { roleId: role.id, permissionId: permissionMap[permName] } },
          update: {},
          create: { roleId: role.id, permissionId: permissionMap[permName] },
        })
      )
    );

    console.log(`✅ Role "${roleName}" with ${perms.length} permissions`);
  }

  // ── 3. Seed default branch ───────────────────────────────────────────────────
  const branch = await prisma.branch.upsert({
    where:  { id: 'branch-calicut-main' },
    update: {},
    create: {
      id:      'branch-calicut-main',
      name:    'Shaa Calicut – Main Store',
      phone:   '0495-2723456',
      email:   'main@shaacalicut.com',
      address: 'Mavoor Road, Kozhikode, Kerala – 673004',
    },
  });
  console.log(`✅ Default branch: ${branch.name}`);

  // ── 4. Seed first admin user ──────────────────────────────────────────────────
  const adminRole = await prisma.role.findUnique({ where: { name: 'admin' } });
  if (!adminRole) throw new Error('Admin role not found — check step 2');

  const passwordHash = await bcrypt.hash('12345678', 12);

  const admin = await prisma.user.upsert({
    where:  { email: 'admin@shaa.com' },
    update: {},
    create: {
      name:         'System Admin',
      email:        'admin@shaa.com',
      passwordHash,
      roleId:       adminRole.id,
      branchId:     branch.id,
      status:       'ACTIVE',
    },
  });

  console.log(`✅ Admin user: ${admin.email}  (change password immediately!)`);
  console.log('🎉 Seed complete.');
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());