# One image runs the API and serves the Angular admin on the same origin.
#   docker build -t younizify .
#   docker run -p 3000:3000 --env-file .env.production younizify
# On start it applies pending database migrations, then starts the server.
# Set RUN_MIGRATIONS=false to skip that (e.g. when a release step runs them).

ARG NODE_VERSION=22

# ---- build: install everything, build the API and the admin ----
FROM node:${NODE_VERSION}-alpine AS build
WORKDIR /app
RUN corepack enable
# Schema and Prisma config first: `pnpm install` runs `prisma generate`.
COPY package.json pnpm-lock.yaml ./
COPY prisma.config.ts ./
COPY apps/api/prisma ./apps/api/prisma
RUN pnpm install --frozen-lockfile
COPY . .
ENV NX_DAEMON=false NX_NO_CLOUD=true
RUN pnpm nx run-many -t build -p api admin --configuration=production

# ---- prod-deps: runtime node_modules only ----
FROM node:${NODE_VERSION}-alpine AS prod-deps
WORKDIR /app
RUN corepack enable
COPY package.json pnpm-lock.yaml prisma.config.ts ./
COPY apps/api/prisma ./apps/api/prisma
# Install scripts fetch the Prisma migration engine used by `prisma migrate deploy`.
RUN pnpm install --frozen-lockfile --prod

# ---- runtime ----
FROM node:${NODE_VERSION}-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production \
    PORT=3000 \
    ADMIN_STATIC_DIR=/app/admin
COPY --from=prod-deps /app/node_modules ./node_modules
COPY package.json prisma.config.ts ./
COPY apps/api/prisma ./apps/api/prisma
COPY --from=build /app/dist/apps/api ./dist/apps/api
COPY --from=build /app/dist/apps/admin/browser ./admin
COPY docker/entrypoint.sh /usr/local/bin/entrypoint.sh
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD wget -qO- "http://127.0.0.1:${PORT}/api/health" > /dev/null || exit 1
# The entrypoint execs node, so SIGTERM from the host reaches it and Nest shuts down cleanly.
ENTRYPOINT ["/usr/local/bin/entrypoint.sh"]
CMD ["node", "dist/apps/api/main.js"]
