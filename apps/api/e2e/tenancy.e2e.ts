import { beforeAll, describe, expect, it } from 'vitest';
import { Client, signUp } from './helpers';

/** Two accounts, each with its own organization, checked for leaks between tenants. */
describe('tenancy', () => {
  let ana: Client;
  let ben: Client;
  let acme: string;
  let globex: string;

  beforeAll(async () => {
    const a = await signUp('Ana');
    const b = await signUp('Ben');
    ana = a.client;
    ben = b.client;
    acme = a.orgId;
    globex = b.orgId;
  });

  it('gives every account one organization it owns', async () => {
    const me = await ana.get('/auth/me');
    expect(me.body.memberships).toHaveLength(1);
    expect(me.body.memberships[0]).toMatchObject({ organizationId: acme, role: 'OWNER' });
  });

  it('renames your own organization', async () => {
    const res = await ana.patch(`/orgs/${acme}`, { name: '  Acme Inc.  ' });
    expect(res.status).toBe(200);
    expect(res.body.name).toBe('Acme Inc.');
    expect((await ana.patch(`/orgs/${acme}`, { name: '' })).status).toBe(400);
  });

  it('hides other organizations completely (404, not 403)', async () => {
    expect((await ben.get(`/orgs/${acme}`)).status).toBe(404);
    expect((await ben.patch(`/orgs/${acme}`, { name: 'Pwned' })).status).toBe(404);
    expect((await ana.get(`/orgs/${acme}`)).body.name).not.toBe('Pwned');
    expect((await ana.get(`/orgs/${globex}`)).status).toBe(404);
    expect((await ana.get('/orgs/not-a-uuid')).status).toBe(404);
  });
});
