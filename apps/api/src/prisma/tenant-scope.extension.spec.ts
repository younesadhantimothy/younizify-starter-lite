import { describe, expect, it, vi } from 'vitest';

// Capture the extension definition instead of needing a database.
vi.mock('../generated/prisma/client', () => ({
  Prisma: { defineExtension: (ext: unknown) => ext },
}));

import { tenantScope } from './tenant-scope.extension';

type Hook = (p: {
  model?: string;
  operation: string;
  args: unknown;
  query: (a: unknown) => unknown;
}) => unknown;
const hook = (orgId: string) =>
  (tenantScope(orgId) as unknown as { query: { $allModels: { $allOperations: Hook } } }).query
    .$allModels.$allOperations;

const run = (model: string, operation: string, args: unknown) =>
  hook('org-1')({ model, operation, args, query: (a) => a });

describe('tenantScope', () => {
  it('adds organizationId to reads and bulk writes on tenant models', async () => {
    await expect(run('Membership', 'findMany', { where: { role: 'OWNER' } })).resolves.toEqual({
      where: { role: 'OWNER', organizationId: 'org-1' },
    });
    await expect(run('Membership', 'deleteMany', undefined)).resolves.toEqual({
      where: { organizationId: 'org-1' },
    });
    await expect(run('Membership', 'count', {})).resolves.toEqual({
      where: { organizationId: 'org-1' },
    });
  });

  it('overrides a different organizationId passed by the caller', async () => {
    await expect(
      run('Membership', 'findFirst', { where: { organizationId: 'org-2' } }),
    ).resolves.toEqual({
      where: { organizationId: 'org-1' },
    });
  });

  it('stamps organizationId on creates', async () => {
    await expect(
      run('Membership', 'create', { data: { userId: 'u', organizationId: 'org-2' } }),
    ).resolves.toEqual({
      data: { userId: 'u', organizationId: 'org-1' },
    });
    await expect(
      run('Membership', 'createMany', { data: [{ userId: 'a' }, { userId: 'b' }] }),
    ).resolves.toEqual({
      data: [
        { userId: 'a', organizationId: 'org-1' },
        { userId: 'b', organizationId: 'org-1' },
      ],
    });
  });

  it('rejects single-row operations that cannot be scoped', async () => {
    await expect(run('Membership', 'update', { where: { id: 'x' }, data: {} })).rejects.toThrow(
      /not tenant-scoped/,
    );
    await expect(run('Membership', 'findUnique', { where: { id: 'x' } })).rejects.toThrow(
      /not tenant-scoped/,
    );
  });

  it('leaves non-tenant models alone', async () => {
    const args = { where: { id: 'u1' } };
    await expect(run('User', 'findUnique', args)).resolves.toBe(args);
  });
});
