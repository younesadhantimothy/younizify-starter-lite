/* eslint-disable @typescript-eslint/no-explicit-any -- tests read loosely typed JSON responses */
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { API, LOG_FILE } from './env';

export interface Res<T = any> {
  status: number;
  body: T;
  headers: Headers;
}

/** A tiny HTTP client that keeps cookies, like a browser would. */
export class Client {
  token?: string;
  private cookies = new Map<string, string>();

  async req<T = any>(
    method: string,
    path: string,
    body?: unknown,
    opts: { headers?: Record<string, string>; raw?: string; bearer?: string } = {},
  ): Promise<Res<T>> {
    const headers: Record<string, string> = { ...opts.headers };
    if (body !== undefined) headers['content-type'] = 'application/json';
    const bearer = opts.bearer ?? this.token;
    if (bearer) headers['authorization'] = `Bearer ${bearer}`;
    if (this.cookies.size) {
      headers['cookie'] = [...this.cookies].map(([k, v]) => `${k}=${v}`).join('; ');
    }
    const res = await fetch(path.startsWith('http') ? path : API + path, {
      method,
      headers,
      body: opts.raw ?? (body !== undefined ? JSON.stringify(body) : undefined),
      redirect: 'manual',
    });
    for (const c of res.headers.getSetCookie()) {
      const [pair] = c.split(';');
      const i = pair.indexOf('=');
      const name = pair.slice(0, i);
      const value = pair.slice(i + 1);
      if (!value || /expires=Thu, 01 Jan 1970/i.test(c)) this.cookies.delete(name);
      else this.cookies.set(name, value);
    }
    const text = await res.text();
    let parsed: unknown = text;
    try {
      parsed = text ? JSON.parse(text) : undefined;
    } catch {
      // not JSON
    }
    return { status: res.status, body: parsed as T, headers: res.headers };
  }

  get = <T = any>(path: string) => this.req<T>('GET', path);
  post = <T = any>(path: string, body?: unknown) => this.req<T>('POST', path, body ?? {});
  patch = <T = any>(path: string, body?: unknown) => this.req<T>('PATCH', path, body);
  delete = <T = any>(path: string) => this.req<T>('DELETE', path);

  hasCookie(name: string) {
    return this.cookies.has(name);
  }

  cookie(name: string) {
    return this.cookies.get(name);
  }
}

export function uniqueEmail(prefix = 'user') {
  return `${prefix}-${randomUUID().slice(0, 8)}@e2e.test`;
}

/** Registers a new user (with their own organization) and returns a signed-in client. */
export async function signUp(name = 'Test User', email = uniqueEmail()) {
  const client = new Client();
  const res = await client.post('/auth/register', { name, email, password: 'Password123!' });
  if (res.status !== 201)
    throw new Error(`register failed: ${res.status} ${JSON.stringify(res.body)}`);
  client.token = res.body.accessToken;
  const orgId: string = res.body.user.memberships[0].organizationId;
  return { client, email, orgId, user: res.body.user };
}

/**
 * Reads the newest email sent to `to` from the API log (MAIL_TRANSPORT=console).
 * Emails are sent from the job queue, so this waits briefly for it to appear.
 */
export async function lastEmail(to: string, subjectIncludes?: string) {
  for (let i = 0; i < 40; i++) {
    const log = readFileSync(LOG_FILE, 'utf8');
    const blocks = log.split(`──── email to ${to} ────`).slice(1);
    const match = blocks
      .map((b) => b.split('────────────────────────────')[0])
      .reverse()
      .find((b) => !subjectIncludes || b.includes(subjectIncludes));
    if (match) {
      const token = /[?&]token=([^\s&]+)/.exec(match)?.[1];
      return { text: match, token: token ? decodeURIComponent(token) : undefined };
    }
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error(`No email to ${to}${subjectIncludes ? ` about "${subjectIncludes}"` : ''}`);
}
