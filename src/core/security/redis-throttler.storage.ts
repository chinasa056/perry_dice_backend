import { Inject, Injectable } from '@nestjs/common';
import type { ThrottlerStorage } from '@nestjs/throttler';
import { ConfigService } from '@nestjs/config';
import { Redis } from 'ioredis';
import { REDIS_CLIENT } from '../redis/redis.constants.js';
import {
  redisOperationDuration,
  redisOperationsTotal,
} from '../logging/metrics.registry.js';

const incrementScript = `
local blocked = redis.call('PTTL', KEYS[2])
if blocked > 0 then
  return { redis.call('GET', KEYS[1]) or '0', redis.call('PTTL', KEYS[1]), blocked }
end
local total = redis.call('INCR', KEYS[1])
if total == 1 then redis.call('PEXPIRE', KEYS[1], ARGV[1]) end
local windowTtl = redis.call('PTTL', KEYS[1])
if total > tonumber(ARGV[2]) then
  redis.call('SET', KEYS[2], '1', 'PX', ARGV[3], 'NX')
end
return { total, windowTtl, redis.call('PTTL', KEYS[2]) }
`;

@Injectable()
export class RedisThrottlerStorage implements ThrottlerStorage {
  private readonly environment: string;

  constructor(
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
    config: ConfigService,
  ) {
    this.environment = config.getOrThrow<string>('NODE_ENV');
  }

  async increment(
    key: string,
    ttl: number,
    limit: number,
    blockDuration: number,
    throttlerName: string,
  ) {
    const prefix = `perrydice:${this.environment}:throttle:${throttlerName}:${key}`;
    const startedAt = performance.now();
    try {
      const [total, timeToExpire, timeToBlockExpire] = (await this.redis.eval(
        incrementScript,
        2,
        prefix,
        `${prefix}:blocked`,
        ttl,
        limit,
        blockDuration,
      )) as [number, number, number];

      redisOperationsTotal.inc({
        operation: 'throttle.increment',
        outcome: 'success',
      });
      return {
        totalHits: Number(total),
        timeToExpire: Math.max(0, Number(timeToExpire)),
        isBlocked: Number(timeToBlockExpire) > 0,
        timeToBlockExpire: Math.max(0, Number(timeToBlockExpire)),
      };
    } catch (error) {
      redisOperationsTotal.inc({
        operation: 'throttle.increment',
        outcome: 'error',
      });
      throw error;
    } finally {
      redisOperationDuration.observe(
        { operation: 'throttle.increment' },
        (performance.now() - startedAt) / 1000,
      );
    }
  }
}
