import { validateEnvironment } from '../../src/core/config/environment.js';

const validConfig = {
  DATABASE_URL: 'postgresql://user:password@localhost:5432/perrydice_test',
  REDIS_URL: 'redis://localhost:6379/15',
  JWT_SECRET: 'test-only-random-secret-of-at-least-32-characters',
  NODE_ENV: 'test',
};

describe('validateEnvironment', () => {
  it('validates and types the supported environment configuration', () => {
    const result = validateEnvironment(validConfig);

    expect(result.NODE_ENV).toBe('test');
    expect(result.PROCESS_ROLE).toBe('http');
    expect(result.PORT).toBe(3000);
    expect(result.DB_POOL_MAX).toBe(10);
    expect(result.CORS_ORIGINS).toEqual(['http://localhost:3000']);
  });

  it('rejects missing database configuration without echoing a URL', () => {
    expect(() =>
      validateEnvironment({ ...validConfig, DATABASE_URL: '' }),
    ).toThrow('DATABASE_URL is required');
  });

  it('rejects placeholder or short signing secrets', () => {
    expect(() =>
      validateEnvironment({
        ...validConfig,
        JWT_SECRET: 'replace-with-secret',
      }),
    ).toThrow('JWT_SECRET must be a non-placeholder secret');
  });

  it('rejects wildcard CORS origins and malformed ports', () => {
    expect(() =>
      validateEnvironment({ ...validConfig, CORS_ORIGINS: '*' }),
    ).toThrow('CORS_ORIGINS must be comma-separated HTTP(S) origins');
    expect(() =>
      validateEnvironment({ ...validConfig, PORT: '70000' }),
    ).toThrow('PORT must be an integer');
  });

  it('rejects unsupported runtime roles', () => {
    expect(() =>
      validateEnvironment({ ...validConfig, PROCESS_ROLE: 'scheduler' }),
    ).toThrow('PROCESS_ROLE must be http, worker, or all');
  });

  it('requires production email configuration and forbids exposing OTPs outside development', () => {
    expect(() =>
      validateEnvironment({ ...validConfig, NODE_ENV: 'production' }),
    ).toThrow('email delivery must be configured');
    expect(() =>
      validateEnvironment({
        ...validConfig,
        NODE_ENV: 'production',
        RESEND_API_KEY: 're_test',
        RESEND_FROM_EMAIL: 'Perry Dice <no-reply@example.com>',
        AUTH_EXPOSE_TEST_OTP: 'true',
      }),
    ).toThrow('AUTH_EXPOSE_TEST_OTP is only allowed');
    expect(
      validateEnvironment({ ...validConfig, AUTH_EXPOSE_TEST_OTP: 'true' })
        .AUTH_EXPOSE_TEST_OTP,
    ).toBe(true);
  });
});
