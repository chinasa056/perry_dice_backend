import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as request from 'supertest';
import { App } from 'supertest/types';
import { configureApp } from '../../src/configure-app.js';

const testDatabaseUrl = process.env.TEST_DATABASE_URL;
const testRedisUrl = process.env.TEST_REDIS_URL;
if (!testDatabaseUrl || !testRedisUrl) {
  throw new Error(
    'E2E tests require explicit TEST_DATABASE_URL and TEST_REDIS_URL values',
  );
}
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = testDatabaseUrl;
process.env.REDIS_URL = testRedisUrl;
process.env.JWT_SECRET ??= 'test-only-random-secret-of-at-least-32-characters';
// Load the module after supplying test-only secrets required by JWT providers.
const { AppModule } = await import('../../src/app.module.js');

describe('AppController (e2e)', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await configureApp(app, app.get(ConfigService));
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('returns the standard success envelope from the public root endpoint', () => {
    return request(app.getHttpServer())
      .get('/api')
      .expect(200)
      .expect(({ body }) => {
        expect(body).toMatchObject({
          success: true,
          message: 'Request successful',
          data: 'Hello World!',
          path: '/api',
        });
        expect(body.timestamp).toEqual(expect.any(String));
      });
  });

  it('serves the OpenAPI JSON and Scalar UI', async () => {
    await request(app.getHttpServer())
      .get('/api/openapi.json')
      .expect(200)
      .expect(({ body }) => {
        expect(body.openapi).toMatch(/^3\./);
        expect(body.paths['/api/auth/register'].post).toBeDefined();
        expect(body.paths['/api/auth/login'].post).toBeDefined();
        expect(body.paths['/api/auth/me'].get.security).toBeDefined();
        expect(body.paths['/api/auth/register'].post.security).toBeUndefined();
        expect(body.components.securitySchemes.bearer).toBeDefined();
      });

    await request(app.getHttpServer())
      .get('/api/docs')
      .expect(200)
      .expect('Content-Type', /html/);
  });

  it('reports liveness separately from dependency readiness', async () => {
    await request(app.getHttpServer()).get('/api/health/live').expect(200);
    await request(app.getHttpServer())
      .get('/api/health/ready')
      .expect(200)
      .expect(({ body }) => {
        expect(body.data.status).toBe('ok');
        expect(body.data.info.postgres.status).toBe('up');
        expect(body.data.info.redis.status).toBe('up');
      });
  });

  it('applies HTTP hardening and rejects unknown request fields', async () => {
    await request(app.getHttpServer())
      .get('/api/health/live')
      .expect('X-Content-Type-Options', 'nosniff')
      .expect('X-Frame-Options', 'SAMEORIGIN');

    await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({
        email: 'invalid@example.com',
        password: 'valid-password',
        isAdmin: true,
      })
      .expect(400)
      .expect(({ body }) => {
        expect(body.success).toBe(false);
        expect(JSON.stringify(body)).not.toContain('stack');
      });
  });
});
