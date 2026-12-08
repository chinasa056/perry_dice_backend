import { ConfigService } from '@nestjs/config';
import { jest } from '@jest/globals';
import { Redis } from 'ioredis';
import { PinoLogger } from 'nestjs-pino';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../../src/core/database/prisma.service.js';
import { OutboxService } from '../../src/core/events/outbox.service.js';

describe('platform dependency lifecycle', () => {
  const databaseUrl = process.env.TEST_DATABASE_URL;
  const redisUrl = process.env.TEST_REDIS_URL;

  if (!databaseUrl || !redisUrl) {
    throw new Error(
      'Integration tests require explicit TEST_DATABASE_URL and TEST_REDIS_URL values',
    );
  }

  const prismaConfig = new ConfigService({
    DATABASE_URL: databaseUrl,
    DB_POOL_MAX: 2,
    DB_CONNECT_TIMEOUT_MS: 3000,
  });
  const logger = { error: jest.fn() } as unknown as PinoLogger;
  let prisma: PrismaService;
  let redis: Redis;

  beforeAll(async () => {
    prisma = new PrismaService(prismaConfig, logger);
    redis = new Redis(redisUrl, {
      lazyConnect: true,
      connectTimeout: 3000,
      commandTimeout: 1000,
      maxRetriesPerRequest: 1,
    });
    await expect(prisma.$queryRaw`SELECT 1`).resolves.toBeDefined();
    await expect(redis.ping()).resolves.toBe('PONG');
  });

  afterAll(async () => {
    await prisma?.onModuleDestroy();
    if (redis?.status === 'ready') await redis.quit();
    else redis?.disconnect();
  });

  it('connects to the dedicated PostgreSQL and Redis test endpoints', () => {
    expect(prisma).toBeDefined();
    expect(redis.status).toBe('ready');
  });

  it('commits outbox rows atomically with the caller transaction', async () => {
    const outbox = new OutboxService(prisma);
    const eventId = randomUUID();
    const event = {
      eventId,
      eventType: 'platform.test-recorded',
      aggregateType: 'platform-test',
      aggregateId: eventId,
      payload: { source: 'integration-test' },
    };

    try {
      await expect(
        prisma.$transaction(async (transaction) => {
          await outbox.record(transaction, event);
          throw new Error('force transaction rollback');
        }),
      ).rejects.toThrow('force transaction rollback');
      await expect(
        prisma.outboxEvent.findUnique({ where: { eventId } }),
      ).resolves.toBeNull();

      await outbox.recordStandalone(event);
      await expect(
        prisma.outboxEvent.findUnique({ where: { eventId } }),
      ).resolves.toMatchObject({
        status: 'PENDING',
        eventType: event.eventType,
      });
    } finally {
      await prisma.outboxEvent.deleteMany({ where: { eventId } });
    }
  });
});
