import { Injectable } from '@nestjs/common';
import type { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../database/prisma.service.js';
import type { DomainEvent } from './domain-event.types.js';

@Injectable()
export class OutboxService {
  constructor(private readonly prisma: PrismaService) {}

  /** Call inside the same Prisma transaction that commits the business change. */
  async record<TPayload>(
    transaction: Prisma.TransactionClient,
    event: DomainEvent<TPayload>,
  ): Promise<void> {
    await transaction.outboxEvent.create({
      data: {
        eventId: event.eventId,
        eventType: event.eventType,
        aggregateType: event.aggregateType,
        aggregateId: event.aggregateId,
        payload: event.payload as Prisma.InputJsonValue,
      },
    });
  }

  /** Convenience for standalone platform events; business writes should pass their transaction. */
  async recordStandalone<TPayload>(
    event: DomainEvent<TPayload>,
  ): Promise<void> {
    await this.prisma.$transaction((transaction) =>
      this.record(transaction, event),
    );
  }
}
