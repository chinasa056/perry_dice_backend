import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { OUTBOX_QUEUE } from '../queues/queue.constants.js';
import { OutboxDispatcher } from './outbox-dispatcher.service.js';
import { OutboxService } from './outbox.service.js';

const workerRuntimeEnabled = ['worker', 'all'].includes(
  process.env.PROCESS_ROLE ?? 'http',
);

@Module({
  imports: workerRuntimeEnabled
    ? [
        BullModule.registerQueue({
          name: OUTBOX_QUEUE,
          defaultJobOptions: {
            attempts: 8,
            backoff: { type: 'exponential', delay: 1000 },
            removeOnComplete: { age: 86400, count: 10000 },
            removeOnFail: { age: 604800 },
          },
        }),
      ]
    : [],
  providers: [
    OutboxService,
    ...(workerRuntimeEnabled ? [OutboxDispatcher] : []),
  ],
  exports: [OutboxService],
})
export class EventsModule {}
