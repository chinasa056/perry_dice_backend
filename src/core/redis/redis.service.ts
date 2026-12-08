import { Inject, Injectable, OnModuleDestroy } from '@nestjs/common';
import { PinoLogger } from 'nestjs-pino';
import { Redis } from 'ioredis';
import { REDIS_CLIENT } from './redis.constants.js';
import {
  redisOperationDuration,
  redisOperationsTotal,
} from '../logging/metrics.registry.js';

@Injectable()
export class RedisService implements OnModuleDestroy {
  constructor(
    @Inject(REDIS_CLIENT) readonly client: Redis,
    private readonly logger: PinoLogger,
  ) {
    this.logger.setContext(RedisService.name);
    this.client.on('error', (error) => {
      this.logger.error({ errorName: error.name }, 'Redis connection error');
    });
  }

  async ping(): Promise<void> {
    const startedAt = performance.now();
    try {
      const result = await this.client.ping();
      if (result !== 'PONG') throw new Error('Redis health check failed');
      redisOperationsTotal.inc({
        operation: 'health.ping',
        outcome: 'success',
      });
    } catch (error) {
      redisOperationsTotal.inc({ operation: 'health.ping', outcome: 'error' });
      throw error;
    } finally {
      redisOperationDuration.observe(
        { operation: 'health.ping' },
        (performance.now() - startedAt) / 1000,
      );
    }
  }

  async onModuleDestroy(): Promise<void> {
    if (this.client.status === 'ready') await this.client.quit();
    else this.client.disconnect();
  }
}
