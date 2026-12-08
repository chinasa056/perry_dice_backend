# Perrydice API

NestJS 11 modular monolith with Prisma ORM 7, PostgreSQL, Redis/BullMQ infrastructure, security middleware, structured logging, health checks and generated OpenAPI documentation. Existing registration/login functionality remains in place; Module 0 does not add new authentication flows or game/payment features.

## Requirements

- Node.js 22.22.3+ or 24.15+
- PostgreSQL 15+
- Redis 7+
- k6 (optional, for performance runs)
- npm

Prisma ORM 7 is the stable Prisma release used by this project.

## Setup

```bash
npm ci
cp .env.example .env
```

Set PostgreSQL and Redis URLs and replace `JWT_SECRET` with a cryptographically random value of at least 32 characters. Set explicit `CORS_ORIGINS`. Keep `.env` out of source control. In deployed environments, inject secrets using the hosting secret manager and rotate them through a reviewed process.

```bash
npm run db:generate
npm run db:deploy
npm run start:dev
```

`db:generate` generates the Prisma Client from `prisma/schema.prisma`. `db:deploy` applies reviewed migrations without generating or applying migrations at application startup. For schema changes, use `npm run db:migrate` during development and commit the reviewed migration. Existing databases without migration history must be verified and baselined as described in [database operations](docs/engineering/infrastructure/database-operations.md).

## API reference

- Scalar UI: `http://localhost:3000/api/docs`
- OpenAPI JSON: `http://localhost:3000/api/openapi.json`
- Swagger UI: `http://localhost:3000/api/openapi`

Authorize in Scalar with the access token returned by login or registration.

## Endpoints

| Method | Path                 | Access     | Purpose                            |
| ------ | -------------------- | ---------- | ---------------------------------- |
| POST   | `/api/auth/register` | Public     | Create an account and return a JWT |
| POST   | `/api/auth/login`    | Public     | Authenticate and return a JWT      |
| GET    | `/api/auth/me`       | Bearer JWT | Return authenticated token claims  |
| GET    | `/api`               | Public     | Starter hello endpoint             |
| GET    | `/api/health/live`   | Public     | Process liveness                   |
| GET    | `/api/health/ready`  | Public     | PostgreSQL and Redis readiness     |
| GET    | `/api/metrics`       | Bearer JWT | Prometheus metrics scrape          |

Registration and login accept `{ "email": "name@example.com", "password": "at-least-8-characters" }`. Passwords are hashed with bcrypt and never returned. JWTs expire after `JWT_EXPIRES_IN` (default `15m`).

## HTTP conventions

Successful responses use:

```json
{
  "success": true,
  "message": "Request successful",
  "data": {},
  "timestamp": "2026-11-27T00:00:00.000Z",
  "path": "/api/example"
}
```

Errors use:

```json
{
  "success": false,
  "error": {
    "statusCode": 400,
    "message": ["email must be an email"],
    "error": "Bad Request"
  },
  "timestamp": "2026-11-27T00:00:00.000Z",
  "path": "/api/example"
}
```

The global validation pipe transforms DTO values, strips unknown fields, and rejects requests containing unknown fields. DTOs use class-validator rules and explicit Swagger property metadata.

## Authentication decorators

- `@Public()` exempts a route from the global JWT guard.
- `@CurrentUser()` injects the validated JWT claims.
- `@Roles('ADMIN')` restricts an endpoint to a role; combine with the global `RolesGuard`.
- `@ApiBearerAuth()` documents protected routes in OpenAPI.

The global Redis-backed rate limiter fails closed when Redis is unavailable. `/api/health/live` intentionally checks only the process; `/api/health/ready` checks PostgreSQL and Redis. The metrics route is JWT-protected and should additionally be restricted by deployment network policy.

The same code supports `PROCESS_ROLE=http` (default) and `PROCESS_ROLE=worker`. Run a separate worker process with `npm run start:prod` and `PROCESS_ROLE=worker` to dispatch outbox events without opening an HTTP listener. `PROCESS_ROLE=all` enables both roles in one process for local development; use distinct HTTP and worker processes when scaling.

## Project structure

```text
src/core/         validated configuration, database, Redis, queues, events, security, health, logging
src/shared/       reusable decorators and API response contracts
src/modules/auth/ existing registration, login, JWT strategy and DTOs
src/common/       shared testing helpers
prisma/           Prisma 7 config, schema and reviewed migrations
test/             unit, integration and E2E suites
perf/k6/          baseline HTTP load test
docs/engineering/ architecture, security, operations and handoff notes
```

## Development

```bash
npm run start:dev
npm run build
npm run lint:check
npm run format:check
npm run typecheck
npm run db:validate
npm run test:unit
```

Integration and E2E tests require dedicated `TEST_DATABASE_URL` and `TEST_REDIS_URL` endpoints. Never point them at development or production data. Set `DATABASE_URL` to the same disposable test database when running Prisma commands. The test suite does not launch Docker or containers.

Install k6 separately, then set `BASE_URL` and run `npm run perf:k6` against a non-production target. Results are not a capacity claim.

Configure production secrets through the deployment environment, run reviewed database updates as a release step, and build with `npm run build` before starting `npm run start:prod`.
