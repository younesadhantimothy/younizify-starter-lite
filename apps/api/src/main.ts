import { Logger, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { AppConfig } from './config/app-config.service';
import { serveAdmin } from './serve-admin';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    // Webhook signature checks need the exact bytes the provider sent.
    rawBody: true,
  });
  const config = app.get(AppConfig);

  app.setGlobalPrefix('api');
  app.enableShutdownHooks();
  // Behind a proxy (Render, Railway, Fly, nginx) so req.ip is the client IP for rate limits and sessions.
  app.set('trust proxy', 1);
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          // Org logos can come from an S3/R2 bucket or a signed URL.
          'img-src': ["'self'", 'data:', 'blob:', 'https:'],
          // HTTPS is the host's job; this would break a plain-http `docker run` on localhost.
          'upgrade-insecure-requests': null,
        },
      },
    }),
  );
  app.use(cookieParser());
  app.enableCors({ origin: config.get('CORS_ORIGINS'), credentials: true });
  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
  );

  if (!config.isProduction) {
    const doc = new DocumentBuilder()
      .setTitle('Younizify API')
      .setVersion('0.1.0')
      .addBearerAuth()
      .addBearerAuth(
        { type: 'http', scheme: 'bearer', description: 'Organization API key (yz_...)' },
        'api-key',
      )
      .build();
    SwaggerModule.setup('api/docs', app, () => SwaggerModule.createDocument(app, doc), {
      jsonDocumentUrl: 'api/docs/openapi.json',
    });
  }

  const adminDir = config.get('ADMIN_STATIC_DIR');
  if (adminDir) serveAdmin(app, adminDir);

  const port = config.get('PORT');
  await app.listen(port);

  // Lets `nx serve api` know the server is ready.
  if (process.env['NX_READY_SIGNAL_SOCKET']) {
    try {
      const load = new Function('s', 'return import(s)') as (
        s: string,
      ) => Promise<{ emitReadySignal(server: unknown): boolean }>;
      (await load('@nx/js/ready-signal')).emitReadySignal(app.getHttpServer());
    } catch {
      // @nx/js isn't installed (production image)
    }
  }
  Logger.log(`API running on http://localhost:${port}/api (docs: /api/docs)`, 'Bootstrap');
}

bootstrap();
