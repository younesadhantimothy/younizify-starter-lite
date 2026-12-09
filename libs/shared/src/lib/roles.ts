/**
 * Organization roles, from most to least privileged.
 * Kept in sync with the `Role` enum in apps/api/prisma/schema.prisma.
 */
export const ROLES = ['OWNER', 'ADMIN', 'MEMBER', 'VIEWER'] as const;
export type Role = (typeof ROLES)[number];

const ROLE_RANK: Record<Role, number> = {
  OWNER: 4,
  ADMIN: 3,
  MEMBER: 2,
  VIEWER: 1,
};

export function isRole(value: unknown): value is Role {
  return typeof value === 'string' && (ROLES as readonly string[]).includes(value);
}

/** True when `a` is at least as privileged as `b`. */
export function roleAtLeast(a: Role, b: Role): boolean {
  return ROLE_RANK[a] >= ROLE_RANK[b];
}

/**
 * Whether a member with `actor` role may give `target` role to someone
 * (or change/remove someone who currently has `target`).
 * Owners can manage everyone; admins can manage members and viewers.
 */
export function canManageRole(actor: Role, target: Role): boolean {
  if (actor === 'OWNER') return true;
  if (actor === 'ADMIN') return ROLE_RANK[target] < ROLE_RANK.ADMIN;
  return false;
}
