import 'dotenv/config';
import { defineConfig } from 'prisma/config';

export default defineConfig({
  schema: 'apps/api/prisma/schema.prisma',
  migrations: {
    path: 'apps/api/prisma/migrations',
    seed: 'tsx apps/api/prisma/seed.ts',
  },
  datasource: {
    // Empty is fine for `prisma generate` (runs on install, before .env exists);
    // migrate/seed/studio need it set.
    url: process.env['DATABASE_URL'] ?? '',
  },
});
