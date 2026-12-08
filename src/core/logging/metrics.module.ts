import { Module } from '@nestjs/common';
import { EventsModule } from '../events/events.module.js';
import { MetricsController } from './metrics.controller.js';
import { MetricsCollector } from './metrics-collector.service.js';

@Module({
  imports: [EventsModule],
  controllers: [MetricsController],
  providers: [MetricsCollector],
})
export class MetricsModule {}
