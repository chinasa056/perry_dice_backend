import { InjectQueue } from '@nestjs/bullmq';
import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PinoLogger } from 'nestjs-pino';
import { Queue } from 'bullmq';
import { PrismaService } from '../database/prisma.service.js';
import { OUTBOX_EVENT_JOB, OUTBOX_QUEUE } from '../queues/queue.constants.js';
import type { DomainEvent } from './domain-event.types.js';

interface ClaimedOutboxEvent {
  id: string;
  eventId: string;
  eventType: string;
  aggregateType: string;
  aggregateId: string;
  payload: unknown;
  attempts: number;
}

@Injectable()
export class OutboxDispatcher implements OnModuleInit, OnModuleDestroy {
  private timer?: NodeJS.Timeout;
  private activeDispatch?: Promise<void>;

  constructor(
    private readonly prisma: PrismaService,
    @InjectQueue(OUTBOX_QUEUE) private readonly queue: Queue<DomainEvent>,
    private readonly config: ConfigService,
    private readonly logger: PinoLogger,
  ) {
    this.logger.setContext(OutboxDispatcher.name);
  }

  onModuleInit(): void {
    if (this.config.getOrThrow<string>('PROCESS_ROLE') === 'http') return;
    this.timer = setInterval(() => this.startDispatch(), 1000);
    this.timer.unref();
    this.startDispatch();
  }

  async onModuleDestroy(): Promise<void> {
    if (this.timer) clearInterval(this.timer);
    if (!this.activeDispatch) return;
    let timeout: NodeJS.Timeout | undefined;
    await Promise.race([
      this.activeDispatch,
      new Promise<void>((resolve) => {
        timeout = setTimeout(resolve, 5000);
      }),
    ]);
    if (timeout) clearTimeout(timeout);
  }

  private startDispatch(): void {
    if (this.activeDispatch) return;
    this.activeDispatch = this.dispatchBatch()
      .catch((error: unknown) => {
        this.logger.error(
          { errorName: error instanceof Error ? error.name : 'UnknownError' },
          'Outbox dispatch poll failed',
        );
      })
      .finally(() => {
        this.activeDispatch = undefined;
      });
  }

  private async dispatchBatch(): Promise<void> {
    const events = await this.prisma.$transaction(
      (transaction) =>
        transaction.$queryRaw<ClaimedOutboxEvent[]>`
        WITH candidates AS (
          SELECT id
          FROM outbox_events
          WHERE status IN ('PENDING', 'PROCESSING')
            AND available_at <= NOW()
            AND (locked_at IS NULL OR locked_at < NOW() - INTERVAL '60 seconds')
          ORDER BY created_at ASC
          FOR UPDATE SKIP LOCKED
          LIMIT 50
        )
        UPDATE outbox_events AS event
        SET status = 'PROCESSING', locked_at = NOW(), attempts = attempts + 1
        FROM candidates
        WHERE event.id = candidates.id
        RETURNING event.id, event.event_id AS "eventId", event.event_type AS "eventType",
          event.aggregate_type AS "aggregateType", event.aggregate_id AS "aggregateId",
          event.payload, event.attempts
      `,
    );

    for (const row of events) await this.publish(row);
  }

  private async publish(row: ClaimedOutboxEvent): Promise<void> {
    const event: DomainEvent = {
      eventId: row.eventId,
      eventType: row.eventType,
      aggregateType: row.aggregateType,
      aggregateId: row.aggregateId,
      payload: row.payload,
    };

    try {
      await this.queue.add(OUTBOX_EVENT_JOB, event, { jobId: row.eventId });
      await this.prisma.outboxEvent.update({
        where: { id: row.id },
        data: { status: 'PUBLISHED', publishedAt: new Date(), lockedAt: null },
      });
    } catch (error) {
      const maxAttempts = 8;
      const permanentlyFailed = row.attempts >= maxAttempts;
      const delayMs = Math.min(
        1000 * 2 ** Math.min(row.attempts - 1, 10),
        15 * 60 * 1000,
      );
      await this.prisma.outboxEvent.update({
        where: { id: row.id },
        data: {
          status: permanentlyFailed ? 'FAILED' : 'PENDING',
          availableAt: new Date(Date.now() + delayMs),
          lockedAt: null,
          lastErrorCode: error instanceof Error ? error.name : 'UnknownError',
        },
      });
      this.logger.error(
        {
          eventId: row.eventId,
          attempt: row.attempts,
          errorName: error instanceof Error ? error.name : 'UnknownError',
        },
        permanentlyFailed
          ? 'Outbox event exhausted retries'
          : 'Outbox event dispatch failed; scheduled retry',
      );
    }
  }
}
