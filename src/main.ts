import 'dotenv/config';
import { startTracing, stopTracing } from './core/logging/tracing.js';
import type { Server } from 'node:http';
import { validateEnvironment } from './core/config/environment.js';

async function bootstrap() {
  const environment = validateEnvironment(process.env);
  startTracing();
  const [
    { NestFactory },
    { ConfigService },
    { Logger },
    { AppModule },
    { configureApp },
  ] = await Promise.all([
    import('@nestjs/core'),
    import('@nestjs/config'),
    import('nestjs-pino'),
    import('./app.module.js'),
    import('./configure-app.js'),
  ]);
  if (environment.PROCESS_ROLE === 'worker') {
    const application = await NestFactory.createApplicationContext(AppModule, {
      bufferLogs: true,
    });
    application.useLogger(application.get(Logger));
    application.enableShutdownHooks();
    application.get(Logger).log('Worker runtime started');
    return;
  }

  const app = await NestFactory.create(AppModule, {
    bodyParser: false,
    bufferLogs: true,
  });
  app.useLogger(app.get(Logger));
  app.enableShutdownHooks();
  const config = app.get(ConfigService);
  await configureApp(app, config);
  const server = (await app.listen(
    config.getOrThrow<number>('PORT'),
  )) as Server;
  server.requestTimeout = 30_000;
  server.headersTimeout = 35_000;
  server.keepAliveTimeout = 5_000;
  server.maxRequestsPerSocket = 1000;
  app.get(Logger).log('Application listening');
}

bootstrap().catch(async (error: unknown) => {
  const message =
    error instanceof Error ? error.message : 'Unknown startup error';
  process.stderr.write(`Application startup failed: ${message}\n`);
  await stopTracing().catch(() => undefined);
  process.exitCode = 1;
});
