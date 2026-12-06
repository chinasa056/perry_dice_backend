# Perrydice API

NestJS 11 backend starter with Prisma ORM 7, PostgreSQL, JWT authentication, request validation, consistent response envelopes, and generated OpenAPI documentation.

## Requirements

- Node.js 22.22.3+ or 24.15+
- PostgreSQL 15+
- npm

Prisma ORM 7 is the stable Prisma release used by this project.

## Setup

```bash
npm install
cp .env.example .env
```

Set `DATABASE_URL` to your PostgreSQL connection string and replace `JWT_SECRET` with a random secret of at least 32 characters. Keep `.env` out of source control.

```bash
npm run db:generate
npm run db:init
npm run start:dev
```

`db:generate` generates the Prisma Client from `prisma/schema.prisma`. `db:init` creates and applies the initial migration. For later schema changes, run `npm run db:migrate` during development and commit the generated migration; use `npm run db:deploy` in deployed environments.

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
| GET    | `/api`               | Bearer JWT | Starter health/hello endpoint      |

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

The global validation pipe transforms DTO values, strips unknown fields, and rejects requests containing unknown fields. DTOs named `*.dto.ts` feed both validation and the Swagger CLI plugin.

## Authentication decorators

- `@Public()` exempts a route from the global JWT guard.
- `@CurrentUser()` injects the validated JWT claims.
- `@Roles('ADMIN')` restricts an endpoint to a role; combine with the global `RolesGuard`.
- `@ApiBearerAuth()` documents protected routes in OpenAPI.

## Project structure

```text
src/common/       decorators, guards, exception filter, interceptor, Swagger config
src/modules/auth/ registration, login, JWT strategy, auth DTOs
prisma/           Prisma schema and migrations
src/prisma/       Nest injectable Prisma Client service
```

## Development

```bash
npm run start:dev
npm run build
npm run test
npm run test:e2e
```

Configure production secrets through the deployment environment, run reviewed database updates as a release step, and build with `npm run build` before starting `npm run start:prod`.
