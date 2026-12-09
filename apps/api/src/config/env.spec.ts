import { validateEnv } from './env';

const base = {
  DATABASE_URL: 'postgresql://u:p@localhost:5432/db',
  JWT_ACCESS_SECRET: 'x'.repeat(48),
};

describe('validateEnv', () => {
  it('uses the dev defaults when nothing is set', () => {
    const env = validateEnv(base);
    expect(env.APP_URL).toBe('http://localhost:4200');
    expect(env.API_URL).toBe('http://localhost:3000');
    expect(env.CORS_ORIGINS).toEqual(['http://localhost:4200']);
  });

  it('puts the API on the app URL when the API serves the admin', () => {
    const env = validateEnv({
      ...base,
      NODE_ENV: 'production',
      APP_URL: 'https://app.example.com/',
      ADMIN_STATIC_DIR: '/app/admin',
    });
    expect(env.APP_URL).toBe('https://app.example.com');
    expect(env.API_URL).toBe('https://app.example.com');
    expect(env.CORS_ORIGINS).toEqual(['https://app.example.com']);
  });

  it('requires APP_URL in production', () => {
    expect(() => validateEnv({ ...base, NODE_ENV: 'production' })).toThrow(/APP_URL/);
  });

  it('prefers API_PORT over PORT', () => {
    expect(validateEnv({ ...base, PORT: '8080' }).PORT).toBe(8080);
    expect(validateEnv({ ...base, PORT: '8080', API_PORT: '3001' }).PORT).toBe(3001);
  });
});
