import { Controller, Get, Res } from '@nestjs/common';
import type { Response } from 'express';
import { SkipThrottle } from '@nestjs/throttler';
import { metricsRegistry } from './metrics.registry.js';
import { MetricsCollector } from './metrics-collector.service.js';

@Controller()
export class MetricsController {
  constructor(private readonly collector: MetricsCollector) {}

  @Get('metrics')
  @SkipThrottle()
  async scrape(@Res() response: Response): Promise<void> {
    await this.collector.collectDependencies();
    response
      .status(200)
      .setHeader('content-type', metricsRegistry.contentType)
      .send(await metricsRegistry.metrics());
  }
}
