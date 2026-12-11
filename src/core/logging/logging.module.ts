import { Global, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { LoggerModule } from 'nestjs-pino';
import { TracingShutdown } from './tracing.js';

const sensitivePaths = [
  'req.headers.authorization',
  'req.headers.cookie',
  'req.headers.x-api-key',
  'req.body.password',
  'req.body.otp',
  'req.body.currentPassword',
  'req.body.newPassword',
  'res.headers.set-cookie',
  '*.DATABASE_URL',
  '*.REDIS_URL',
  '*.JWT_SECRET',
  '*.password',
  '*.accessToken',
  '*.refreshToken',
  '*.refreshTokenHash',
  '*.codeHash',
  '*.otp',
  '*.token',
  '*.secret',
  '*.authorization',
  '*.cookie',
  'err.message',
  'err.stack',
  'error.message',
  'error.stack',
];

@Global()
@Module({
  imports: [
    LoggerModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        pinoHttp: {
          level: config.getOrThrow<string>('LOG_LEVEL'),
          redact: { paths: sensitivePaths, censor: '[REDACTED]' },
          genReqId: (request, response) => {
            const supplied = request.headers['x-request-id'];
            const requestId =
              typeof supplied === 'string' && /^[\w.-]{1,100}$/.test(supplied)
                ? supplied
                : crypto.randomUUID();
            response.setHeader('x-request-id', requestId);
            return requestId;
          },
          autoLogging: {
            ignore: (request) => request.url === '/api/health/live',
          },
          serializers: {
            req: (request: { id?: string; method?: string; url?: string }) => ({
              id: request.id,
              method: request.method,
              url: request.url,
            }),
            res: (response: { statusCode?: number }) => ({
              statusCode: response.statusCode,
            }),
          },
        },
      }),
    }),
  ],
  providers: [TracingShutdown],
  exports: [LoggerModule],
})
export class LoggingModule {}
