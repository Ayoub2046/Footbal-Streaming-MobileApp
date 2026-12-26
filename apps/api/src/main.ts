import 'reflect-metadata';
import type { IncomingMessage } from 'http';
import { Logger, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { json, raw, urlencoded } from 'express';
import { AppModule } from './app.module';
import {
  apiRateLimitMiddleware,
  securityHeadersMiddleware,
} from './common/security.middleware';

async function bootstrap() {
  const logger = new Logger('SomStreamAPI');
  const app = await NestFactory.create(AppModule);

  app.setGlobalPrefix('api');

  // Allow direct binary uploads (video clips & branding images up to 52 MB) ONLY on the admin storage upload route
  app.use(
    '/api/admin/storage/upload',
    raw({
      type: ['video/mp4', 'video/webm', 'video/quicktime', 'image/jpeg', 'image/jpg', 'image/png', 'image/webp'],
      limit: '52mb',
    })
  );

  // Strict payload size limits on all normal JSON endpoints to prevent large-body DoS
  app.use(
    json({
      limit: '1mb',
      verify: (req: IncomingMessage & { rawBody?: string }, _res, buf) => {
        req.rawBody = buf.toString('utf8');
      },
    })
  );
  app.use(urlencoded({ extended: true, limit: '1mb' }));

  // Defensive HTTP security headers & rate limiting
  app.use(securityHeadersMiddleware);
  app.use(apiRateLimitMiddleware);

  const allowedOrigins = (
    process.env.CORS_ORIGINS ??
    'http://localhost:3000,http://127.0.0.1:3000,http://localhost:8081,http://127.0.0.1:8081'
  )
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  app.enableCors({
    origin: allowedOrigins,
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    })
  );

  const port = Number(process.env.PORT ?? 4000);
  await app.listen(port, '0.0.0.0');
  logger.log(`SomStream NestJS API running on http://127.0.0.1:${port}/api`);
}

bootstrap();
