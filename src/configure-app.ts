import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import express from 'express';
import helmet from 'helmet';
import { PinoLogger } from 'nestjs-pino';
import { SwaggerModule } from '@nestjs/swagger';
import { apiReference } from '@scalar/nestjs-api-reference';
import { ApiExceptionFilter } from './core/filters/api-exception.filter.js';
import { ResponseInterceptor } from './core/interceptors/response.interceptor.js';
import { createOpenApiDocument } from './core/config/swagger/swagger.config.js';
import {
  httpRequestDuration,
  httpRequestsTotal,
} from './core/logging/metrics.registry.js';
import type { Request, Response, NextFunction } from 'express';
import { performance } from 'node:perf_hooks';

export async function configureApp(
  app: INestApplication,
  config: ConfigService,
) {
  app.setGlobalPrefix('api');
  app.use(helmet());
  app.enableCors({
    origin: config.getOrThrow<string[]>('CORS_ORIGINS'),
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['content-type', 'authorization', 'x-request-id'],
    maxAge: 600,
  });
  app.use((request: Request, response: Response, next: NextFunction) => {
    const startedAt = performance.now();
    response.on('finish', () => {
      const routedRequest = request as unknown as {
        route?: { path?: string };
      };
      const labels = {
        method: request.method,
        route: routedRequest.route?.path ?? 'unmatched',
        status_code: String(response.statusCode),
      };
      httpRequestsTotal.inc(labels);
      httpRequestDuration.observe(
        labels,
        (performance.now() - startedAt) / 1000,
      );
    });
    next();
  });
  app.use(express.json({ limit: config.getOrThrow<string>('BODY_LIMIT') }));
  app.use(
    express.urlencoded({
      extended: false,
      limit: config.getOrThrow<string>('BODY_LIMIT'),
      parameterLimit: 100,
    }),
  );
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );
  app.useGlobalFilters(new ApiExceptionFilter(await app.resolve(PinoLogger)));
  app.useGlobalInterceptors(new ResponseInterceptor());

  const document = createOpenApiDocument(app);
  SwaggerModule.setup('openapi', app, document, {
    useGlobalPrefix: true,
    jsonDocumentUrl: '/api/openapi.json',
  });
  app.use(
    '/api/docs',
    apiReference({ url: '/api/openapi.json', theme: 'purple' }),
  );
  return document;
}
