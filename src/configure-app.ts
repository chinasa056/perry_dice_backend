import { INestApplication, ValidationPipe } from '@nestjs/common';
import { SwaggerModule } from '@nestjs/swagger';
import { apiReference } from '@scalar/nestjs-api-reference';
import { ApiExceptionFilter } from './core/filters/api-exception.filter.js';
import { ResponseInterceptor } from './core/interceptors/response.interceptor.js';
import { createOpenApiDocument } from './core/config/swagger/swagger.config.js';

export function configureApp(app: INestApplication) {
  app.setGlobalPrefix('api');
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );
  app.useGlobalFilters(new ApiExceptionFilter());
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
