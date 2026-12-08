import type { ConnectionOptions } from 'bullmq';

export function createQueueRedisConnection(
  connectionString: string,
  connectTimeout: number,
): ConnectionOptions {
  const url = new URL(connectionString);
  return {
    host: url.hostname,
    port: Number(url.port || (url.protocol === 'rediss:' ? 6380 : 6379)),
    ...(url.username ? { username: decodeURIComponent(url.username) } : {}),
    ...(url.password ? { password: decodeURIComponent(url.password) } : {}),
    ...(url.pathname.length > 1 ? { db: Number(url.pathname.slice(1)) } : {}),
    ...(url.protocol === 'rediss:' ? { tls: {} } : {}),
    connectTimeout,
    lazyConnect: true,
    enableReadyCheck: true,
    maxRetriesPerRequest: null,
    retryStrategy: (attempt: number) =>
      attempt <= 5 ? Math.min(attempt * 250, 2000) : null,
  };
}
