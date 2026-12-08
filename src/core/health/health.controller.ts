import { Controller, Get } from '@nestjs/common';
import { HealthCheck, HealthCheckService } from '@nestjs/terminus';
import { SkipThrottle } from '@nestjs/throttler';
import { Public } from '../../shared/decorators/public.decorator.js';
import { PrismaService } from '../database/prisma.service.js';
import { RedisService } from '../redis/redis.service.js';

@Public()
@Controller('health')
export class HealthController {
  constructor(
    private readonly health: HealthCheckService,
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  @Get('live')
  @HealthCheck()
  @SkipThrottle()
  liveness() {
    return this.health.check([
      () => Promise.resolve({ application: { status: 'up' as const } }),
    ]);
  }

  @Get('ready')
  @HealthCheck()
  @SkipThrottle()
  readiness() {
    return this.health.check([
      async () => {
        await this.prisma.$queryRaw`SELECT 1`;
        return { postgres: { status: 'up' as const } };
      },
      async () => {
        await this.redis.ping();
        return { redis: { status: 'up' as const } };
      },
    ]);
  }
}
