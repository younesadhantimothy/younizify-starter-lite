import { defineConfig } from 'vitest/config';

/**
 * API feature tests: start the built API against a separate database and
 * test it over HTTP. Run with `pnpm test:e2e` (or `pnpm nx e2e api`).
 */
export default defineConfig(() => ({
  root: import.meta.dirname,
  cacheDir: '../../node_modules/.vite/apps/api-e2e',
  resolve: { tsconfigPaths: true },
  test: {
    name: 'api-e2e',
    watch: false,
    environment: 'node',
    include: ['e2e/**/*.e2e.ts'],
    globalSetup: ['e2e/global-setup.ts'],
    // One API process and one database for the whole run.
    fileParallelism: false,
    testTimeout: 20_000,
    hookTimeout: 60_000,
    reporters: ['default'],
  },
}));
