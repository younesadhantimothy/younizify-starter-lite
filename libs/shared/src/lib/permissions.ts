import { Role } from './roles';

/**
 * Every permission the app knows about. Add new ones here and grant them in
 * ROLE_PERMISSIONS; the API guards and the Angular guards/directive read the
 * same matrix, so both sides stay in step.
 */
export const PERMISSIONS = [
  'org:read',
  'org:update',
  'org:delete',
  'members:read',
  'members:invite',
  'members:update-role',
  'members:remove',
  'billing:read',
  'billing:manage',
  'audit:read',
  'api-keys:manage',
  'projects:read',
  'projects:write',
] as const;
export type Permission = (typeof PERMISSIONS)[number];

const VIEWER: Permission[] = ['org:read', 'members:read', 'projects:read'];
const MEMBER: Permission[] = [...VIEWER, 'projects:write'];
const ADMIN: Permission[] = [
  ...MEMBER,
  'org:update',
  'members:invite',
  'members:update-role',
  'members:remove',
  'billing:read',
  'audit:read',
  'api-keys:manage',
];
const OWNER: Permission[] = [...ADMIN, 'org:delete', 'billing:manage'];

export const ROLE_PERMISSIONS: Record<Role, ReadonlySet<Permission>> = {
  OWNER: new Set(OWNER),
  ADMIN: new Set(ADMIN),
  MEMBER: new Set(MEMBER),
  VIEWER: new Set(VIEWER),
};

export function hasPermission(role: Role | null | undefined, permission: Permission): boolean {
  return !!role && ROLE_PERMISSIONS[role].has(permission);
}

export function hasAllPermissions(
  role: Role | null | undefined,
  permissions: readonly Permission[],
): boolean {
  return permissions.every((p) => hasPermission(role, p));
}
