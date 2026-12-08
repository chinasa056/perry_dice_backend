import { Module } from '@nestjs/common';
import { AppConfigModule } from './config/config.module.js';
import { PrismaModule } from './database/prisma.module.js';
import { HealthModule } from './health/health.module.js';
import { EventsModule } from './events/events.module.js';
import { LoggingModule } from './logging/logging.module.js';
import { MetricsModule } from './logging/metrics.module.js';
import { QueuesModule } from './queues/queues.module.js';
import { RedisModule } from './redis/redis.module.js';
import { SecurityModule } from './security/security.module.js';

@Module({
  imports: [
    AppConfigModule,
    LoggingModule,
    PrismaModule,
    RedisModule,
    QueuesModule,
    EventsModule,
    SecurityModule,
    HealthModule,
    MetricsModule,
  ],
  exports: [
    AppConfigModule,
    LoggingModule,
    PrismaModule,
    RedisModule,
    QueuesModule,
  ],
})
export class PlatformModule {}
