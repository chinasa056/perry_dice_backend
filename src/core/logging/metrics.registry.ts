import {
  collectDefaultMetrics,
  Counter,
  Gauge,
  Histogram,
  Registry,
} from '@prometheus-io/client';

export const metricsRegistry = new Registry();
metricsRegistry.setDefaultLabels({ service: 'perrydice-api' });
collectDefaultMetrics({ register: metricsRegistry, prefix: 'perrydice_' });

export const httpRequestsTotal = new Counter({
  name: 'perrydice_http_requests_total',
  help: 'Completed HTTP requests by method, route template and status code.',
  labelNames: ['method', 'route', 'status_code'],
  registers: [metricsRegistry],
});

export const httpRequestDuration = new Histogram({
  name: 'perrydice_http_request_duration_seconds',
  help: 'HTTP request duration in seconds by method, route template and status code.',
  labelNames: ['method', 'route', 'status_code'],
  buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5],
  registers: [metricsRegistry],
});

export const postgresPoolConnections = new Gauge({
  name: 'perrydice_postgres_pool_connections',
  help: 'PostgreSQL adapter pool connections by state.',
  labelNames: ['state'],
  registers: [metricsRegistry],
});

export const postgresPoolMaximum = new Gauge({
  name: 'perrydice_postgres_pool_max_connections',
  help: 'Configured maximum connections for this PostgreSQL pool.',
  registers: [metricsRegistry],
});

export const redisOperationsTotal = new Counter({
  name: 'perrydice_redis_operations_total',
  help: 'Redis operations by bounded operation name and outcome.',
  labelNames: ['operation', 'outcome'],
  registers: [metricsRegistry],
});

export const redisOperationDuration = new Histogram({
  name: 'perrydice_redis_operation_duration_seconds',
  help: 'Redis operation duration in seconds.',
  labelNames: ['operation'],
  buckets: [0.001, 0.0025, 0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1],
  registers: [metricsRegistry],
});

export const queueJobs = new Gauge({
  name: 'perrydice_queue_jobs',
  help: 'BullMQ jobs by queue and state.',
  labelNames: ['queue', 'state'],
  registers: [metricsRegistry],
});

export const outboxEvents = new Gauge({
  name: 'perrydice_outbox_events',
  help: 'Transactional outbox rows by delivery state.',
  labelNames: ['state'],
  registers: [metricsRegistry],
});

export const outboxOldestPendingAge = new Gauge({
  name: 'perrydice_outbox_oldest_pending_age_seconds',
  help: 'Age of the oldest pending outbox event in seconds.',
  registers: [metricsRegistry],
});
