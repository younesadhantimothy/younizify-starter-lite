import { Prisma } from '../generated/prisma/client';

/**
 * Models that carry an `organizationId` column. Add every new tenant-owned
 * model here so `prisma.forOrg(id)` scopes it.
 */
export const TENANT_MODELS = new Set<string>(['Membership']);

const FILTERED_OPERATIONS = new Set([
  'findFirst',
  'findFirstOrThrow',
  'findMany',
  'count',
  'aggregate',
  'groupBy',
  'updateMany',
  'deleteMany',
]);

/**
 * Prisma client extension that injects `organizationId` into reads, bulk
 * writes and creates on tenant models. Single-row `update`/`delete`/`findUnique`
 * take a unique where, so use `updateMany`/`deleteMany`/`findFirst` through the
 * scoped client; those are rejected here to keep the guarantee honest.
 */
export function tenantScope(organizationId: string) {
  return Prisma.defineExtension({
    name: 'tenant-scope',
    query: {
      $allModels: {
        async $allOperations({ model, operation, args, query }) {
          if (!model || !TENANT_MODELS.has(model)) return query(args);
          const a = (args ?? {}) as Record<string, unknown>;

          if (FILTERED_OPERATIONS.has(operation)) {
            a['where'] = { ...((a['where'] as object) ?? {}), organizationId };
            return query(a);
          }
          if (operation === 'create') {
            a['data'] = { ...(a['data'] as object), organizationId };
            return query(a);
          }
          if (operation === 'createMany' || operation === 'createManyAndReturn') {
            const data = a['data'];
            a['data'] = Array.isArray(data)
              ? data.map((d) => ({ ...d, organizationId }))
              : { ...(data as object), organizationId };
            return query(a);
          }
          throw new Error(
            `${model}.${operation} is not tenant-scoped. Use findFirst/updateMany/deleteMany on the scoped client.`,
          );
        },
      },
    },
  });
}
