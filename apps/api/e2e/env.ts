/** Settings shared by the global setup (which starts the API) and the tests. */
export const E2E_PORT = Number(process.env['E2E_API_PORT'] ?? 3999);
export const API = `http://localhost:${E2E_PORT}/api`;

const base = new URL(
  process.env['DATABASE_URL'] ?? 'postgresql://younizify:younizify@localhost:5432/younizify',
);
/**
 * Each run gets its own fresh Postgres schema in your database, created by the
 * migrations and dropped afterwards, so the tests never touch your data.
 */
export const E2E_SCHEMA = process.env['E2E_SCHEMA'] ?? `e2e_${process.pid}_${Date.now()}`;
base.searchParams.set('schema', E2E_SCHEMA);
export const E2E_DATABASE_URL = base.toString();

export const LOG_FILE = `${process.env['TMPDIR'] ?? '/tmp'}/yz-e2e-api-${E2E_PORT}.log`;
