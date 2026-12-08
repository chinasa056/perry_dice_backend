import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PinoLogger } from 'nestjs-pino';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';
import { PrismaClient } from '../../generated/prisma/client.js';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleDestroy {
  private readonly pool: Pool;

  constructor(config: ConfigService, logger: PinoLogger) {
    const pool = new Pool({
      connectionString: config.getOrThrow<string>('DATABASE_URL'),
      max: config.getOrThrow<number>('DB_POOL_MAX'),
      connectionTimeoutMillis: config.getOrThrow<number>(
        'DB_CONNECT_TIMEOUT_MS',
      ),
      idleTimeoutMillis: 30_000,
      allowExitOnIdle: false,
    });
    const adapter = new PrismaPg(pool, {
      disposeExternalPool: true,
      onPoolError: (error) => {
        logger.error({ errorName: error.name }, 'PostgreSQL pool error');
      },
    });
    super({ adapter, log: ['error'] });
    this.pool = pool;
  }

  getPoolStats(): {
    total: number;
    idle: number;
    waiting: number;
    max: number;
  } {
    return {
      total: this.pool.totalCount,
      idle: this.pool.idleCount,
      waiting: this.pool.waitingCount,
      max: this.pool.options.max ?? 10,
    };
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
