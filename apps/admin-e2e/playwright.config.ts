import { defineConfig, devices } from '@playwright/test';

const CI = !!process.env['CI'];

/**
 * Smoke test of the real app: the built API on :3000 and the admin dev server
 * on :4200, against the database in DATABASE_URL (migrations applied).
 * Run with `pnpm test:smoke`. Locally it reuses servers you already have
 * running with `pnpm dev`.
 */
export default defineConfig({
  testDir: './src',
  fullyParallel: false,
  workers: 1,
  retries: CI ? 1 : 0,
  forbidOnly: CI,
  reporter: CI
    ? [['list'], ['html', { open: 'never', outputFolder: '../../dist/playwright-report' }]]
    : 'list',
  outputDir: '../../dist/playwright-results',
  use: {
    baseURL: 'http://localhost:4200',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      command: 'node dist/apps/api/main.js',
      cwd: '../..',
      url: 'http://localhost:3000/api/health',
      reuseExistingServer: !CI,
      timeout: 60_000,
      env: {
        API_PORT: '3000',
        NODE_ENV: 'test',
        MAIL_TRANSPORT: 'console',
        E2E_DISABLE_THROTTLE: 'true',
      },
    },
    {
      command: 'pnpm nx serve admin',
      cwd: '../..',
      url: 'http://localhost:4200',
      reuseExistingServer: !CI,
      timeout: 180_000,
    },
  ],
});
