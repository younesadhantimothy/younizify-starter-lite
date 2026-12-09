import { describe, expect, it } from 'vitest';
import { Client, lastEmail, signUp, uniqueEmail } from './helpers';

describe('auth', () => {
  it('rejects protected routes without a token', async () => {
    const res = await new Client().get('/auth/me');
    expect(res.status).toBe(401);
  });

  it('registers, signs in and refuses a duplicate or wrong password', async () => {
    const { client, email } = await signUp('Ana');
    expect(client.hasCookie('yz_refresh')).toBe(true);
    const me = await client.get('/auth/me');
    expect(me.status).toBe(200);
    expect(me.body.email).toBe(email);
    expect(me.body.memberships[0].role).toBe('OWNER');

    const dup = await new Client().post('/auth/register', {
      name: 'Ana 2',
      email,
      password: 'Password123!',
    });
    expect(dup.status).toBe(409);

    const wrong = await new Client().post('/auth/login', { email, password: 'nope-nope-nope' });
    expect(wrong.status).toBe(401);
    const ok = await new Client().post('/auth/login', { email, password: 'Password123!' });
    expect(ok.status).toBe(200);
    expect(ok.body.accessToken).toBeTruthy();
  });

  it('rotates the refresh token and revokes the session when an old one is replayed', async () => {
    const { client } = await signUp();
    const before = client.cookie('yz_refresh');

    const first = await client.post('/auth/refresh');
    expect(first.status).toBe(200);
    const after = client.cookie('yz_refresh');
    expect(after).not.toBe(before);

    // Someone replays the old cookie: the whole session is revoked.
    const thief = new Client();
    const replay = await thief.req(
      'POST',
      '/auth/refresh',
      {},
      {
        headers: { cookie: `yz_refresh=${before}` },
      },
    );
    expect(replay.status).toBe(401);
    expect((await client.post('/auth/refresh')).status).toBe(401);
  });

  it('logout ends the session', async () => {
    const { client } = await signUp();
    expect((await client.post('/auth/logout')).status).toBe(204);
    expect((await client.post('/auth/refresh')).status).toBe(401);
  });

  it('verifies the email address from the emailed link and sends a welcome email', async () => {
    const { client, email } = await signUp();
    const { token } = await lastEmail(email, 'Verify your email');
    expect(token).toBeTruthy();
    expect((await client.post('/auth/verify-email', { token })).status).toBe(204);
    expect((await client.get('/auth/me')).body.emailVerified).toBe(true);
    await lastEmail(email, 'Welcome to');
    // A link works once.
    expect((await client.post('/auth/verify-email', { token })).status).toBe(400);
  });

  it('resets a forgotten password and signs out every device', async () => {
    const { client, email } = await signUp();
    expect((await new Client().post('/auth/forgot-password', { email })).status).toBe(204);
    // Unknown addresses get the same answer, so accounts can't be discovered.
    expect(
      (await new Client().post('/auth/forgot-password', { email: uniqueEmail() })).status,
    ).toBe(204);

    const { token } = await lastEmail(email, 'Reset your password');
    const reset = await new Client().post('/auth/reset-password', {
      token,
      password: 'NewPassword456!',
    });
    expect(reset.status).toBe(204);

    expect((await client.post('/auth/refresh')).status).toBe(401);
    expect(
      (await new Client().post('/auth/login', { email, password: 'Password123!' })).status,
    ).toBe(401);
    expect(
      (await new Client().post('/auth/login', { email, password: 'NewPassword456!' })).status,
    ).toBe(200);
  });

  it('signs out other devices but keeps this one', async () => {
    const { client, email } = await signUp();
    const other = new Client();
    other.token = (
      await other.post('/auth/login', { email, password: 'Password123!' })
    ).body.accessToken;
    expect((await client.get('/auth/sessions')).body).toHaveLength(2);

    expect((await client.post('/auth/sessions/revoke-others')).status).toBe(204);
    expect((await other.get('/auth/me')).status).toBe(401);
    expect((await client.get('/auth/me')).status).toBe(200);
  });
});
