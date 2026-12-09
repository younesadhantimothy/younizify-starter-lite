import { hasAllPermissions, hasPermission, PERMISSIONS, ROLE_PERMISSIONS } from './permissions';
import { canManageRole, roleAtLeast, ROLES } from './roles';

describe('permission matrix', () => {
  it('gives owners every permission', () => {
    for (const p of PERMISSIONS) expect(hasPermission('OWNER', p)).toBe(true);
  });

  it('keeps each role a superset of the role below it', () => {
    for (let i = 0; i < ROLES.length - 1; i++) {
      const higher = ROLE_PERMISSIONS[ROLES[i]];
      for (const p of ROLE_PERMISSIONS[ROLES[i + 1]]) expect(higher.has(p)).toBe(true);
    }
  });

  it('limits viewers to read access', () => {
    expect(hasPermission('VIEWER', 'projects:read')).toBe(true);
    expect(hasPermission('VIEWER', 'projects:write')).toBe(false);
    expect(hasPermission('VIEWER', 'members:invite')).toBe(false);
  });

  it('reserves org deletion and billing changes for owners', () => {
    expect(hasPermission('ADMIN', 'org:delete')).toBe(false);
    expect(hasPermission('ADMIN', 'billing:manage')).toBe(false);
    expect(hasAllPermissions('OWNER', ['org:delete', 'billing:manage'])).toBe(true);
  });

  it('denies everything without a role', () => {
    expect(hasPermission(null, 'org:read')).toBe(false);
  });
});

describe('role helpers', () => {
  it('ranks roles', () => {
    expect(roleAtLeast('ADMIN', 'MEMBER')).toBe(true);
    expect(roleAtLeast('VIEWER', 'MEMBER')).toBe(false);
  });

  it('lets admins manage only lower roles', () => {
    expect(canManageRole('ADMIN', 'MEMBER')).toBe(true);
    expect(canManageRole('ADMIN', 'ADMIN')).toBe(false);
    expect(canManageRole('ADMIN', 'OWNER')).toBe(false);
    expect(canManageRole('OWNER', 'OWNER')).toBe(true);
    expect(canManageRole('MEMBER', 'VIEWER')).toBe(false);
  });
});
