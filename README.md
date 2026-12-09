# Younizify Starter Lite

A free, MIT-licensed **NestJS + Angular** SaaS starter: sign-up and sign-in, sessions, password reset, email verification, one organization per account, an Angular Material admin with dark mode, tests, and a Docker image that deploys anywhere.

It's the free edition of the [Younizify Starter Kit](https://younizify.com). Same code style and structure, fewer features.

## What's inside

| Area            | What you get                                                                                                                                                                                                                                    |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Monorepo        | Nx with `apps/api` (NestJS 12), `apps/admin` (Angular 22) and `libs/shared` (types and the permission matrix used by both)                                                                                                                      |
| Database        | PostgreSQL + Prisma 7, migrations, seed script, Docker Compose for local Postgres                                                                                                                                                               |
| Auth            | Email + password (Argon2id), email verification, password reset, change password, short-lived JWT access tokens, rotating refresh tokens in an httpOnly cookie with reuse detection, per-device session list and remote sign-out, rate limiting |
| Organizations   | Each account gets one organization at sign-up; tenant-scoped Prisma client (`prisma.forOrg(orgId)`), role and permission guards on both sides                                                                                                   |
| Admin UI        | Angular Material 3 (signals, zoneless), responsive down to phones, light/dark/system theme, sign-in/up, forgot/reset password, verify email, dashboard, organization settings, account                                                          |
| Email           | Console in development, [Resend](https://resend.com) in production, branded templates, queued with retries                                                                                                                                      |
| Background jobs | BullMQ on Redis when `REDIS_URL` is set, in-process otherwise                                                                                                                                                                                   |
| Quality         | Strict TypeScript, ESLint, Vitest unit tests, API feature tests against a real Postgres, Playwright smoke test, GitHub Actions CI                                                                                                               |
| Deploy          | One Docker image (the API serves the admin on the same URL and runs migrations on start), Render Blueprint, `fly.toml`, Docker Compose with automatic HTTPS                                                                                     |

### Lite vs the full kit

|                                                                         |   Lite (free)   |         Full kit         |
| ----------------------------------------------------------------------- | :-------------: | :----------------------: |
| Email + password auth, sessions, reset, verification                    |        ✓        |            ✓             |
| Angular admin, dark mode, Docker, deploy configs, tests                 |        ✓        |            ✓             |
| Organizations                                                           | One per account | Unlimited, with switcher |
| Team invites, Owner/Admin/Member/Viewer roles                           |                 |            ✓             |
| Google and GitHub sign-in, two-factor authentication                    |                 |            ✓             |
| Stripe and PayMongo (GCash, Maya) billing, plans, trials, feature gates |                 |            ✓             |
| Super-admin with impersonation, audit log, API keys, uploads to S3/R2   |                 |            ✓             |
| Docs site: add a feature, add a payment provider, deploy guides         |                 |            ✓             |

[Get the full kit →](https://younizify.com)

## Quick start

Requirements: **Node.js 22.12+**, **pnpm 10** (`corepack enable`), and **Docker** (or any PostgreSQL 15+).

```bash
pnpm install                # also generates the Prisma client
cp .env.example .env        # then set JWT_ACCESS_SECRET (openssl rand -base64 48)
pnpm dev:db                 # starts Postgres (and Redis, optional) in Docker
pnpm db:migrate             # creates the tables
pnpm db:seed                # admin@example.com / ChangeMe123!
pnpm dev                    # API on :3000, admin on :4200
```

Open http://localhost:4200. With `MAIL_TRANSPORT=console`, verification and reset emails are printed in the API terminal. API docs: http://localhost:3000/api/docs

## Project structure

```
apps/
  api/                    NestJS API
    prisma/               schema.prisma, migrations, seed.ts
    e2e/                  feature tests (real API, throwaway Postgres schema)
    src/
      auth/               register/login/refresh/logout, verify email, reset password, sessions, guards
      orgs/               the account's organization
      prisma/             PrismaService + tenant-scope extension
      mail/               MailService, templates, console/Resend transports
      jobs/               JobsService (BullMQ or in-process)
      maintenance/        scheduled cleanup of expired sessions and tokens
      config/             typed, validated environment
  admin/                  Angular admin
    src/app/
      core/auth/          AuthService, interceptor, guards, *yzCan directive
      core/org/           OrgContext (current org + role), OrgsApi
      layout/             app shell
      pages/              auth, dashboard, settings, account
  admin-e2e/              Playwright smoke test
libs/
  shared/                 roles, permission matrix, API contracts (used by both apps)
```

## How auth works

- **Access token**: a JWT (15 minutes by default) kept only in memory by the Angular app and sent as `Authorization: Bearer`.
- **Refresh token**: `<sessionId>.<secret>` in an httpOnly, `SameSite=Lax` cookie scoped to `/api/auth`. Only its SHA-256 hash is stored. Each refresh rotates it; replaying an old one revokes the session.
- **Sessions**: every sign-in creates a `Session` row that the global `JwtAuthGuard` checks on each request, so sign-out, password reset and "sign out other devices" take effect immediately.
- **Tokens in emails** are random, single-use, hashed at rest and expire.

Every route requires a valid access token unless it is marked `@Public()`. Org-scoped routes use `@RequirePermissions(...)`, which returns 404 to non-members and 403 when the role lacks the permission.

## Tests

| Command                        | What it runs                                                         |
| ------------------------------ | -------------------------------------------------------------------- |
| `pnpm test`                    | Unit tests                                                           |
| `pnpm test:e2e`                | API feature tests (needs Postgres; creates and drops its own schema) |
| `pnpm test:smoke`              | Playwright smoke test (`pnpm exec playwright install chromium` once) |
| `pnpm lint` / `pnpm typecheck` | ESLint and TypeScript                                                |

## Deploy

```bash
docker build -t my-saas .
docker run -p 3000:3000 \
  -e APP_URL=https://app.example.com \
  -e DATABASE_URL=postgresql://... \
  -e JWT_ACCESS_SECRET="$(openssl rand -base64 48)" \
  my-saas
```

The image runs the API, serves the admin on the same URL, and applies migrations on start. Health check: `/api/health`.

- **Render**: New > Blueprint, pick the repo. `render.yaml` creates the app, Postgres and Redis.
- **Fly.io**: change the app name in `fly.toml`, then `fly launch --no-deploy --copy-config`, set secrets (`APP_URL`, `DATABASE_URL`, `JWT_ACCESS_SECRET`) and `fly deploy`.
- **Railway**: deploy from the repo (it uses the Dockerfile), add Postgres, set the variables above, health check path `/api/health`.
- **A VPS**: set `.env.production`, then `DOMAIN=app.example.com POSTGRES_PASSWORD=... docker compose -f docker-compose.prod.yml up -d --build`. Caddy gets the HTTPS certificate.

In production also set `MAIL_TRANSPORT=resend`, `RESEND_API_KEY` and `MAIL_FROM`, and `REDIS_URL` if you have Redis.

## License

MIT. See [LICENSE](LICENSE).
