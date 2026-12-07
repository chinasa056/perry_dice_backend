import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { App } from 'supertest/types';
import { configureApp } from '../../src/configure-app.js';

process.env.JWT_SECRET ??= 'e2e-only-secret-that-is-long-enough-123456';
process.env.DATABASE_URL ??=
  'postgresql://postgres:password@localhost:5432/perrydice_test';
// Load the module after supplying test-only secrets required by JWT providers.
const { AppModule } = await import('../src/app.module.js');

describe('AppController (e2e)', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    configureApp(app);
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
});

