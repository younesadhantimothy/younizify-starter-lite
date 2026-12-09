import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { describe, expect, it } from 'vitest';
import type { Permission, Role } from '@younizify/shared';
import { PermissionsGuard } from './permissions.guard';

function ctx(role: Role | undefined): ExecutionContext {
  const req = { membership: role ? { id: 'm', organizationId: 'o', role } : undefined };
  return {
    getHandler: () => undefined,
    getClass: () => undefined,
    switchToHttp: () => ({ getRequest: () => req }),
  } as unknown as ExecutionContext;
}

function guard(required: Permission[]) {
  const reflector = { getAllAndOverride: () => required } as unknown as Reflector;
  return new PermissionsGuard(reflector);
}

describe('PermissionsGuard', () => {
  it('allows a role that has every required permission', () => {
    expect(guard(['members:invite', 'org:update']).canActivate(ctx('ADMIN'))).toBe(true);
  });

  it('rejects a role missing one permission', () => {
    expect(() => guard(['org:delete']).canActivate(ctx('ADMIN'))).toThrow(ForbiddenException);
    expect(() => guard(['projects:write']).canActivate(ctx('VIEWER'))).toThrow(ForbiddenException);
  });

  it('rejects when no membership was resolved', () => {
    expect(() => guard([]).canActivate(ctx(undefined))).toThrow(ForbiddenException);
  });
});
