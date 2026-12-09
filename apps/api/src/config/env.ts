import { Logger } from '@nestjs/common';

export interface AppEnv {
  NODE_ENV: 'development' | 'production' | 'test';
  PORT: number;
  DATABASE_URL: string;
  APP_URL: string;
  API_URL: string;
  CORS_ORIGINS: string[];
  JWT_ACCESS_SECRET: string;
  JWT_ACCESS_TTL: string;
  REFRESH_TOKEN_TTL_DAYS: number;
  REQUIRE_EMAIL_VERIFICATION: boolean;
  MAIL_TRANSPORT: 'console' | 'resend';
  MAIL_FROM: string;
  RESEND_API_KEY?: string;
  /** Product name used in emails. */
  APP_NAME: string;
  /** Background jobs run on BullMQ when set; otherwise in-process. */
  REDIS_URL?: string;
  /** Set to false on API instances that should only enqueue jobs, not run them. */
  JOBS_WORKER: boolean;
  /** Folder with the built admin (dist/apps/admin/browser). When set, the API serves it on the same origin. */
  ADMIN_STATIC_DIR?: string;
}

const WEAK_SECRETS = new Set(['change-me-to-a-long-random-string', 'secret', 'changeme']);

/** Validates process.env once at boot and returns a typed config object. */
export function validateEnv(raw: Record<string, unknown>): AppEnv {
  const str = (key: string, fallback?: string): string => {
    const value = raw[key];
    if (typeof value === 'string' && value.trim() !== '') return value.trim();
    if (fallback !== undefined) return fallback;
    throw new Error(`Missing required environment variable ${key}. See .env.example.`);
  };
  const optional = (key: string) => {
    const value = raw[key];
    return typeof value === 'string' && value.trim() !== '' ? value.trim() : undefined;
  };

  const nodeEnv = str('NODE_ENV', 'development') as AppEnv['NODE_ENV'];
  if (nodeEnv === 'production' && !optional('APP_URL')) {
    throw new Error('APP_URL is required in production (the public URL of the app).');
  }
  const appUrl = str('APP_URL', 'http://localhost:4200').replace(/\/$/, '');
  const sameOrigin = Boolean(optional('ADMIN_STATIC_DIR'));
  const env: AppEnv = {
    NODE_ENV: nodeEnv,
    // API_PORT locally (PORT is read by other dev servers too); PORT on hosts like Render/Railway.
    PORT: Number(optional('API_PORT') ?? str('PORT', '3000')),
    DATABASE_URL: str('DATABASE_URL'),
    APP_URL: appUrl,
    // When the API serves the admin (Docker image), both live on one URL.
    API_URL: str('API_URL', sameOrigin ? appUrl : 'http://localhost:3000').replace(/\/$/, ''),
    CORS_ORIGINS: str('CORS_ORIGINS', appUrl)
      .split(',')
      .map((o) => o.trim())
      .filter(Boolean),
    JWT_ACCESS_SECRET: str('JWT_ACCESS_SECRET'),
    JWT_ACCESS_TTL: str('JWT_ACCESS_TTL', '15m'),
    REFRESH_TOKEN_TTL_DAYS: Number(str('REFRESH_TOKEN_TTL_DAYS', '30')),
    REQUIRE_EMAIL_VERIFICATION: str('REQUIRE_EMAIL_VERIFICATION', 'false') === 'true',
    MAIL_TRANSPORT: str('MAIL_TRANSPORT', 'console') as AppEnv['MAIL_TRANSPORT'],
    MAIL_FROM: str('MAIL_FROM', 'Younizify <no-reply@example.com>'),
    RESEND_API_KEY: optional('RESEND_API_KEY'),
    APP_NAME: str('APP_NAME', 'Younizify'),
    REDIS_URL: optional('REDIS_URL'),
    JOBS_WORKER: str('JOBS_WORKER', 'true') !== 'false',
    ADMIN_STATIC_DIR: optional('ADMIN_STATIC_DIR'),
  };

  if (!['console', 'resend'].includes(env.MAIL_TRANSPORT)) {
    throw new Error('MAIL_TRANSPORT must be "console" or "resend".');
  }
  if (env.MAIL_TRANSPORT === 'resend' && !env.RESEND_API_KEY) {
    throw new Error('RESEND_API_KEY is required when MAIL_TRANSPORT=resend.');
  }
  if (env.JWT_ACCESS_SECRET.length < 32 || WEAK_SECRETS.has(env.JWT_ACCESS_SECRET)) {
    if (nodeEnv === 'production') {
      throw new Error('JWT_ACCESS_SECRET must be a random string of at least 32 characters.');
    }
    new Logger('Config').warn(
      'JWT_ACCESS_SECRET is weak. Set a long random value before deploying.',
    );
  }
  return env;
}
