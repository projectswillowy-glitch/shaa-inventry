// src/constants/permissions.ts
// Single source of truth for all permissions and role→permission mappings.
// Role names must match the `name` column in the `Role` table exactly.

export const PERMISSIONS = {
  VIEW_DASHBOARD:   'view_dashboard',
  VIEW_REPORTS:     'view_reports',
  MANAGE_PRODUCTS:  'manage_products',
  MANAGE_BRANCHES:  'manage_branches',
  MANAGE_CUSTOMERS: 'manage_customers',
  MANAGE_SUPPLIERS: 'manage_suppliers',
  MANAGE_SALES:     'manage_sales',
  MANAGE_PURCHASES: 'manage_purchases',
  MANAGE_RETURNS:   'manage_returns',
  MANAGE_EXPENSES:  'manage_expenses',
  MANAGE_USERS:     'manage_users',
  MANAGE_ROLES:     'manage_roles',
  MANAGE_BRANDS:    'manage_brands',

  // ── Journal Vouchers ────────────────────────────────────────────────────────
  MANAGE_JOURNAL:   'manage_journal',   // create / edit / post / reverse / delete

  // ── Coupons ─────────────────────────────────────────────────────────────────
  VIEW_COUPONS:     'view_coupons',     // read-only listing
  USE_COUPONS:      'use_coupons',      // validate + redeem at checkout
  MANAGE_COUPONS:   'manage_coupons',   // create / update / disable / delete
} as const;

export type Permission = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

// ── Role → Permission map ─────────────────────────────────────────────────────
// Used at login time to embed permissions into the JWT.
// Also used to seed the Permission + RolePermission tables on first run.

export const ROLE_PERMISSIONS: Record<string, Permission[]> = {
  admin: [
    PERMISSIONS.VIEW_DASHBOARD,
    PERMISSIONS.VIEW_REPORTS,
    PERMISSIONS.MANAGE_PRODUCTS,
    PERMISSIONS.MANAGE_BRANCHES,
    PERMISSIONS.MANAGE_CUSTOMERS,
    PERMISSIONS.MANAGE_SUPPLIERS,
    PERMISSIONS.MANAGE_SALES,
    PERMISSIONS.MANAGE_PURCHASES,
    PERMISSIONS.MANAGE_RETURNS,
    PERMISSIONS.MANAGE_EXPENSES,
    PERMISSIONS.MANAGE_USERS,
    PERMISSIONS.MANAGE_ROLES,
    PERMISSIONS.MANAGE_BRANDS,
    PERMISSIONS.MANAGE_JOURNAL,
    PERMISSIONS.VIEW_COUPONS,
    PERMISSIONS.USE_COUPONS,
    PERMISSIONS.MANAGE_COUPONS,
  ],

  store_manager: [
    PERMISSIONS.VIEW_DASHBOARD,
    PERMISSIONS.VIEW_REPORTS,
    PERMISSIONS.MANAGE_PRODUCTS,
    PERMISSIONS.MANAGE_CUSTOMERS,
    PERMISSIONS.MANAGE_SALES,
    PERMISSIONS.MANAGE_RETURNS,
    PERMISSIONS.MANAGE_EXPENSES,
    PERMISSIONS.VIEW_COUPONS,
    PERMISSIONS.USE_COUPONS,
    PERMISSIONS.MANAGE_COUPONS,  // managers can create/disable coupons
  ],

  purchase_manager: [
    PERMISSIONS.VIEW_DASHBOARD,
    PERMISSIONS.VIEW_REPORTS,
    PERMISSIONS.MANAGE_PRODUCTS,
    PERMISSIONS.MANAGE_SUPPLIERS,
    PERMISSIONS.MANAGE_PURCHASES,
    PERMISSIONS.MANAGE_RETURNS,
    PERMISSIONS.VIEW_COUPONS,    // can view but not manage coupons
  ],

  billing_staff: [
    PERMISSIONS.VIEW_DASHBOARD,
    PERMISSIONS.MANAGE_SALES,
    PERMISSIONS.MANAGE_CUSTOMERS,
    PERMISSIONS.MANAGE_RETURNS,
    PERMISSIONS.VIEW_COUPONS,
    PERMISSIONS.USE_COUPONS,     // cashiers can validate + redeem at POS
  ],

  accountant: [
    PERMISSIONS.VIEW_DASHBOARD,
    PERMISSIONS.VIEW_REPORTS,
    PERMISSIONS.MANAGE_EXPENSES,
    PERMISSIONS.MANAGE_SALES,
    PERMISSIONS.MANAGE_PURCHASES,
    PERMISSIONS.MANAGE_JOURNAL,  // accountants own journal vouchers
    PERMISSIONS.VIEW_COUPONS,
  ],
};

export function getPermissionsForRole(roleName: string): Permission[] {
  return ROLE_PERMISSIONS[roleName] ?? [PERMISSIONS.VIEW_DASHBOARD];
}

export function roleHasPermission(roleName: string, permission: Permission): boolean {
  return getPermissionsForRole(roleName).includes(permission);
}