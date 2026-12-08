# Current project state

The repository contains NestJS 11, TypeScript, Prisma ORM 7, PostgreSQL configuration, an existing `auth` business module, global validation, response wrapping, OpenAPI/Scalar documentation and starter unit/e2e tests. `prisma.config.ts` uses `defineConfig` and keeps the connection URL outside `schema.prisma`, consistent with Prisma 7.

The application is a modular monolith. Authentication and the `User` table predate Module 0 and are preserved. Redis, BullMQ, an outbox dispatcher, startup validation, HTTP security defaults, health checks, Pino logging, optional OTLP tracing, Prometheus metrics, CI scaffolding and a k6 baseline script are implemented. Managed secrets, production dashboards, deployment configuration and performance evidence are not provided. The aspirational 10-million-user scale is unmeasured.

Run `npm ci` for lockfile-based install, then the relevant `npm run` checks. Database/Redis integration requires explicit local or test service URLs. Apply migrations deliberately; never let startup apply migrations.
