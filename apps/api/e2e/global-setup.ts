import { execFileSync, spawn, type ChildProcess } from 'node:child_process';
import { createWriteStream, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import pg from 'pg';
import { API, E2E_DATABASE_URL, E2E_SCHEMA, E2E_PORT, LOG_FILE } from './env';

const root = resolve(import.meta.dirname, '../../..');
let server: ChildProcess | undefined;

/**
 * Creates a fresh schema with the migrations, then starts the built API (dist/apps/api/main.js)
 * once for all test files. `nx e2e api` builds it first.
 */
export async function setup() {
  const main = resolve(root, 'dist/apps/api/main.js');
  if (!existsSync(main)) throw new Error('Build the API first: pnpm nx build api');

  // migrate deploy creates the schema; it only ever adds to a brand-new one.
  execFileSync('pnpm', ['exec', 'prisma', 'migrate', 'deploy'], {
    cwd: root,
    env: { ...process.env, DATABASE_URL: E2E_DATABASE_URL },
    stdio: 'ignore',
  });

  const log = createWriteStream(LOG_FILE);
  server = spawn(process.execPath, [main], {
    cwd: root,
    env: {
      ...process.env,
      NODE_ENV: 'test',
      API_PORT: String(E2E_PORT),
      DATABASE_URL: E2E_DATABASE_URL,
      API_URL: `http://localhost:${E2E_PORT}`,
      APP_URL: 'http://localhost:4200',
      JWT_ACCESS_SECRET: 'e2e-secret-e2e-secret-e2e-secret-e2e-secret',
      MAIL_TRANSPORT: 'console',
      REQUIRE_EMAIL_VERIFICATION: 'false',
      REDIS_URL: '',
      // Rate limits would trip over the number of sign-ins the suite does.
      E2E_DISABLE_THROTTLE: 'true',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  server.stdout?.pipe(log);
  server.stderr?.pipe(log);

  for (let i = 0; i < 100; i++) {
    if (server.exitCode !== null) throw new Error(`API exited early; see ${LOG_FILE}`);
    try {
      if ((await fetch(`${API}/health`)).ok) return;
    } catch {
      // not up yet
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`API did not start; see ${LOG_FILE}`);
}

export async function teardown() {
  server?.kill('SIGTERM');
  if (process.env['E2E_KEEP_SCHEMA']) return;
  // Drop only the schema this run created.
  const url = new URL(E2E_DATABASE_URL);
  url.searchParams.delete('schema');
  const client = new pg.Client({ connectionString: url.toString() });
  await client.connect();
  await client.query(`DROP SCHEMA IF EXISTS "${E2E_SCHEMA.replace(/"/g, '')}" CASCADE`);
  await client.end();
}
