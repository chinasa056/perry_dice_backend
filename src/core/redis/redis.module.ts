import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Redis } from 'ioredis';
import { REDIS_CLIENT } from './redis.constants.js';
import { RedisService } from './redis.service.js';

@Global()
@Module({
  providers: [
    {
      provide: REDIS_CLIENT,
      inject: [ConfigService],
      useFactory: (config: ConfigService) =>
        new Redis(config.getOrThrow<string>('REDIS_URL'), {
          lazyConnect: true,
          connectTimeout: config.getOrThrow<number>('REDIS_CONNECT_TIMEOUT_MS'),
          commandTimeout: config.getOrThrow<number>('REDIS_COMMAND_TIMEOUT_MS'),
          enableReadyCheck: true,
          maxRetriesPerRequest: config.getOrThrow<number>('REDIS_MAX_RETRIES'),
          retryStrategy: (attempt) =>
            attempt <= config.getOrThrow<number>('REDIS_MAX_RETRIES')
              ? Math.min(attempt * 200, 1500)
              : null,
        }),
    },
    RedisService,
  ],
  exports: [RedisService, REDIS_CLIENT],
})
export class RedisModule {}
