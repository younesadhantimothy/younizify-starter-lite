import { Logger } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import type { NextFunction, Request, Response } from 'express';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';

/**
 * Serves the built Angular admin from the API process, so one service (one URL, one
 * cookie origin) is enough in production. Hashed bundles are cached for a year;
 * index.html is never cached, so a deploy shows up on the next page load.
 */
export function serveAdmin(app: NestExpressApplication, dir: string): void {
  const root = resolve(dir);
  const index = join(root, 'index.html');
  if (!existsSync(index)) {
    Logger.warn(`ADMIN_STATIC_DIR is set but ${index} is missing; not serving the admin.`, 'Admin');
    return;
  }

  app.useStaticAssets(root, {
    index: false,
    setHeaders: (res, path) => {
      const hashed = /[.-][A-Z0-9]{8,}\.(js|css|woff2?)$/i.test(path);
      res.setHeader('Cache-Control', hashed ? 'public, max-age=31536000, immutable' : 'no-cache');
    },
  });

  // Client-side routes (/dashboard, /members, ...) all get index.html.
  app.use((req: Request, res: Response, next: NextFunction) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next();
    if (req.path === '/api' || req.path.startsWith('/api/')) return next();
    if (!req.accepts('html')) return next();
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(index);
  });
  Logger.log(`Serving the admin from ${root}`, 'Admin');
}
