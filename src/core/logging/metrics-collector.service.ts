import { InjectQueue } from '@nestjs/bullmq';
import {
  Injectable,
  OnModuleDestroy,
  OnModuleInit,
  Optional,
} from '@nestjs/common';
import { PinoLogger } from 'nestjs-pino';
import { ConfigService } from '@nestjs/config';
import type { Queue } from 'bullmq';
import { PrismaService } from '../database/prisma.service.js';
import { OUTBOX_QUEUE } from '../queues/queue.constants.js';
import {
  outboxEvents,
  outboxOldestPendingAge,
  postgresPoolConnections,
  postgresPoolMaximum,
  queueJobs,
} from './metrics.registry.js';

@Injectable()
export class MetricsCollector implements OnModuleInit, OnModuleDestroy {
  private timer?: NodeJS.Timeout;
  private refreshPromise?: Promise<void>;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly logger: PinoLogger,
    @Optional() @InjectQueue(OUTBOX_QUEUE) private readonly queue?: Queue,
  ) {
    this.logger.setContext(MetricsCollector.name);
  }

  onModuleInit(): void {
    this.refreshPool();
    if (this.config.getOrThrow<string>('PROCESS_ROLE') === 'http') return;
    this.scheduleRefresh();
    this.timer = setInterval(() => {
      this.refreshPool();
      if (!this.refreshPromise) this.scheduleRefresh();
    }, 15000);
    this.timer.unref();
  }

  async onModuleDestroy(): Promise<void> {
    if (this.timer) clearInterval(this.timer);
    await this.refreshPromise;
  }

  private refreshPool(): void {
    const stats = this.prisma.getPoolStats();
    postgresPoolConnections.set({ state: 'total' }, stats.total);
    postgresPoolConnections.set({ state: 'idle' }, stats.idle);
    postgresPoolConnections.set({ state: 'waiting' }, stats.waiting);
    postgresPoolMaximum.set(stats.max);
  }

  private scheduleRefresh(): void {
    this.refreshPromise = this.collectDependencies().finally(() => {
      this.refreshPromise = undefined;
    });
  }

  async collectDependencies(): Promise<void> {
    try {
      const [jobCounts, eventCounts, oldestPending] = await Promise.all([
        this.queue?.getJobCounts('waiting', 'active', 'delayed', 'failed'),
        this.prisma.outboxEvent.groupBy({
          by: ['status'],
          _count: { _all: true },
        }),
        this.prisma.outboxEvent.aggregate({
          where: { status: 'PENDING' },
          _min: { createdAt: true },
        }),
      ]);

      if (jobCounts) {
        for (const state of ['waiting', 'active', 'delayed', 'failed']) {
          queueJobs.set({ queue: OUTBOX_QUEUE, state }, jobCounts[state] ?? 0);
        }
      }
      for (const state of ['PENDING', 'PROCESSING', 'PUBLISHED', 'FAILED']) {
        const count =
          eventCounts.find((entry) => entry.status === state)?._count._all ?? 0;
        outboxEvents.set({ state }, count);
      }
      const createdAt = oldestPending._min.createdAt;
      outboxOldestPendingAge.set(
        createdAt ? Math.max(0, (Date.now() - createdAt.getTime()) / 1000) : 0,
      );
    } catch (error) {
      this.logger.error(
        { errorName: error instanceof Error ? error.name : 'UnknownError' },
        'Dependency metric collection failed',
      );
    }
  }
}
