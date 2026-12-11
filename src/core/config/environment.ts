export type RuntimeEnvironment =
  'development' | 'test' | 'staging' | 'production';
export type ProcessRole = 'http' | 'worker' | 'all';

export interface EnvironmentConfig {
  NODE_ENV: RuntimeEnvironment;
  PROCESS_ROLE: ProcessRole;
  PORT: number;
  DATABASE_URL: string;
  DB_POOL_MAX: number;
  DB_CONNECT_TIMEOUT_MS: number;
  REDIS_URL: string;
  REDIS_CONNECT_TIMEOUT_MS: number;
  REDIS_COMMAND_TIMEOUT_MS: number;
  REDIS_MAX_RETRIES: number;
  JWT_SECRET: string;
  JWT_EXPIRES_IN: string;
  REFRESH_TOKEN_TTL_DAYS: number;
  RESEND_API_KEY?: string;
  RESEND_FROM_EMAIL?: string;
  AUTH_EXPOSE_TEST_OTP: boolean;
  CORS_ORIGINS: string[];
  BODY_LIMIT: string;
  RATE_LIMIT_TTL_MS: number;
  RATE_LIMIT_LIMIT: number;
  LOG_LEVEL: 'fatal' | 'error' | 'warn' | 'info' | 'debug' | 'trace' | 'silent';
  OTEL_SERVICE_NAME: string;
  OTEL_EXPORTER_OTLP_ENDPOINT?: string;
}

function requiredString(values: Record<string, unknown>, key: string): string {
  const value = values[key];
  if (typeof value !== 'string' || value.trim() === '') {
    throw new Error(`Invalid configuration: ${key} is required`);
  }
  return value.trim();
}

function optionalString(
  values: Record<string, unknown>,
  key: string,
  fallback: string,
): string {
  const value = values[key];
  if (value === undefined || value === null || value === '') return fallback;
  if (typeof value !== 'string') {
    throw new Error(`Invalid configuration: ${key} must be a string`);
  }
  return value.trim();
}

function integer(
  values: Record<string, unknown>,
  key: string,
  defaultValue: number,
  min: number,
  max: number,
): number {
  const raw = values[key] ?? String(defaultValue);
  if (typeof raw !== 'string' && typeof raw !== 'number') {
    throw new Error(`Invalid configuration: ${key} must be a number`);
  }

  const value = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new Error(
      `Invalid configuration: ${key} must be an integer from ${min} to ${max}`,
    );
  }
  return value;
}

function validateUrl(value: string, key: string, protocols: string[]): string {
  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    throw new Error(`Invalid configuration: ${key} must be a valid URL`);
  }
  if (!protocols.includes(parsed.protocol)) {
    throw new Error(
      `Invalid configuration: ${key} has an unsupported protocol`,
    );
  }
  return value;
}

export function validateEnvironment(
  values: Record<string, unknown>,
): EnvironmentConfig {
  const nodeEnv = (values.NODE_ENV ?? 'development') as string;
  if (!['development', 'test', 'staging', 'production'].includes(nodeEnv)) {
    throw new Error('Invalid configuration: NODE_ENV is unsupported');
  }
  const processRole = optionalString(values, 'PROCESS_ROLE', 'http');
  if (!['http', 'worker', 'all'].includes(processRole)) {
    throw new Error(
      'Invalid configuration: PROCESS_ROLE must be http, worker, or all',
    );
  }

  const jwtSecret = requiredString(values, 'JWT_SECRET');
  if (
    jwtSecret.length < 32 ||
    /replace|change|example|placeholder|generate/i.test(jwtSecret)
  ) {
    throw new Error(
      'Invalid configuration: JWT_SECRET must be a non-placeholder secret of at least 32 characters',
    );
  }

  const origins = (values.CORS_ORIGINS ?? 'http://localhost:3000') as string;
  const corsOrigins = origins
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
  if (corsOrigins.length === 0) {
    throw new Error(
      'Invalid configuration: CORS_ORIGINS must contain at least one origin',
    );
  }
  for (const origin of corsOrigins) {
    try {
      const parsed = new URL(origin);
      if (
        !['http:', 'https:'].includes(parsed.protocol) ||
        parsed.origin !== origin
      ) {
        throw new Error();
      }
    } catch {
      throw new Error(
        'Invalid configuration: CORS_ORIGINS must be comma-separated HTTP(S) origins',
      );
    }
  }

  const logLevel = (values.LOG_LEVEL ??
    'info') as EnvironmentConfig['LOG_LEVEL'];
  if (
    !['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'].includes(
      logLevel,
    )
  ) {
    throw new Error('Invalid configuration: LOG_LEVEL is unsupported');
  }

  const jwtExpiresIn = optionalString(values, 'JWT_EXPIRES_IN', '15m');
  if (!/^\d+(ms|s|m|h|d)$/.test(jwtExpiresIn)) {
    throw new Error(
      'Invalid configuration: JWT_EXPIRES_IN must use ms, s, m, h, or d units',
    );
  }

  const resendApiKey = optionalString(values, 'RESEND_API_KEY', '');
  const resendFromEmail = optionalString(values, 'RESEND_FROM_EMAIL', '');
  if (nodeEnv === 'production' && (!resendApiKey || !resendFromEmail)) {
    throw new Error(
      'Invalid configuration: email delivery must be configured in production',
    );
  }
  const senderAddress =
    resendFromEmail.match(/<([^<>]+)>/)?.[1] ?? resendFromEmail;
  if (
    resendFromEmail &&
    !/^[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+$/.test(senderAddress)
  ) {
    throw new Error(
      'Invalid configuration: RESEND_FROM_EMAIL must be an email address',
    );
  }
  const rawExposeTestOtp = values.AUTH_EXPOSE_TEST_OTP ?? 'false';
  if (
    ![true, false, 'true', 'false'].includes(
      rawExposeTestOtp as boolean | string,
    )
  ) {
    throw new Error(
      'Invalid configuration: AUTH_EXPOSE_TEST_OTP must be true or false',
    );
  }
  const exposeTestOtp =
    rawExposeTestOtp === true || rawExposeTestOtp === 'true';
  if (exposeTestOtp && !['development', 'test'].includes(nodeEnv)) {
    throw new Error(
      'Invalid configuration: AUTH_EXPOSE_TEST_OTP is only allowed in development or test',
    );
  }

  const bodyLimit = optionalString(values, 'BODY_LIMIT', '100kb');
  if (!/^\d+(b|kb|mb)$/i.test(bodyLimit)) {
    throw new Error(
      'Invalid configuration: BODY_LIMIT must use b, kb, or mb units',
    );
  }

  const otelEndpoint = optionalString(
    values,
    'OTEL_EXPORTER_OTLP_ENDPOINT',
    '',
  );
  if (otelEndpoint !== '') {
    validateUrl(otelEndpoint, 'OTEL_EXPORTER_OTLP_ENDPOINT', [
      'http:',
      'https:',
    ]);
  }

  return {
    NODE_ENV: nodeEnv as RuntimeEnvironment,
    PROCESS_ROLE: processRole as ProcessRole,
    PORT: integer(values, 'PORT', 3000, 1, 65535),
    DATABASE_URL: validateUrl(
      requiredString(values, 'DATABASE_URL'),
      'DATABASE_URL',
      ['postgres:', 'postgresql:'],
    ),
    DB_POOL_MAX: integer(values, 'DB_POOL_MAX', 10, 1, 200),
    DB_CONNECT_TIMEOUT_MS: integer(
      values,
      'DB_CONNECT_TIMEOUT_MS',
      5000,
      100,
      120000,
    ),
    REDIS_URL: validateUrl(requiredString(values, 'REDIS_URL'), 'REDIS_URL', [
      'redis:',
      'rediss:',
    ]),
    REDIS_CONNECT_TIMEOUT_MS: integer(
      values,
      'REDIS_CONNECT_TIMEOUT_MS',
      3000,
      100,
      120000,
    ),
    REDIS_COMMAND_TIMEOUT_MS: integer(
      values,
      'REDIS_COMMAND_TIMEOUT_MS',
      1000,
      50,
      120000,
    ),
    REDIS_MAX_RETRIES: integer(values, 'REDIS_MAX_RETRIES', 3, 0, 20),
    JWT_SECRET: jwtSecret,
    JWT_EXPIRES_IN: jwtExpiresIn,
    REFRESH_TOKEN_TTL_DAYS: integer(
      values,
      'REFRESH_TOKEN_TTL_DAYS',
      30,
      1,
      365,
    ),
    ...(resendApiKey ? { RESEND_API_KEY: resendApiKey } : {}),
    ...(resendFromEmail ? { RESEND_FROM_EMAIL: resendFromEmail } : {}),
    AUTH_EXPOSE_TEST_OTP: exposeTestOtp,
    CORS_ORIGINS: corsOrigins,
    BODY_LIMIT: bodyLimit,
    RATE_LIMIT_TTL_MS: integer(
      values,
      'RATE_LIMIT_TTL_MS',
      60000,
      1000,
      86400000,
    ),
    RATE_LIMIT_LIMIT: integer(values, 'RATE_LIMIT_LIMIT', 100, 1, 100000),
    LOG_LEVEL: logLevel,
    OTEL_SERVICE_NAME: optionalString(
      values,
      'OTEL_SERVICE_NAME',
      'perrydice-api',
    ),
    ...(otelEndpoint ? { OTEL_EXPORTER_OTLP_ENDPOINT: otelEndpoint } : {}),
  };
}
