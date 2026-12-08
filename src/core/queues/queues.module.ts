import { BullModule } from '@nestjs/bullmq';
import { Global, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { createQueueRedisConnection } from './redis-connection.js';

const queueRuntimeEnabled = ['worker', 'all'].includes(
  process.env.PROCESS_ROLE ?? 'http',
);

@Global()
@Module({
  imports: queueRuntimeEnabled
    ? [
        BullModule.forRootAsync({
          imports: [ConfigModule],
          inject: [ConfigService],
          useFactory: (config: ConfigService) => ({
            connection: createQueueRedisConnection(
              config.getOrThrow<string>('REDIS_URL'),
              config.getOrThrow<number>('REDIS_CONNECT_TIMEOUT_MS'),
            ),
            defaultJobOptions: {
              attempts: 8,
              backoff: { type: 'exponential', delay: 1000 },
              removeOnComplete: { age: 86400, count: 10000 },
              removeOnFail: { age: 604800 },
            },
          }),
        }),
      ]
    : [],
  exports: queueRuntimeEnabled ? [BullModule] : [],
})
export class QueuesModule {}
