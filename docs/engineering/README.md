# Engineering handbook

This handbook describes the Perry Dice backend as implemented today and records the next platform steps. It does not claim production readiness or a measured capacity of 10 million concurrent users.

## Status

- **Implemented:** NestJS 11, TypeScript, Prisma ORM 7 with PostgreSQL adapter, Module 1 identity and authentication implementation (pending database-backed verification), request DTO validation, response envelope, OpenAPI/Scalar docs, and unit tests.
- **Being established:** shared configuration, lifecycle management, Redis and queue adapters, security defaults, health, logs, metrics, and event delivery conventions.
- **Deferred:** payments, wallet, gameplay, multiplayer coordination, production operations, deployment topology, and capacity claims.

Read [current project state](handoffs/current-project-state.md) for the working tree summary and [ADR-0001](decisions/ADR-0001-modular-monolith.md) for the architecture choice.

Module documentation: [Module 0 foundation](modules/00-platform-foundation/implementation.md) and [Module 1 identity and authentication](modules/01-identity-and-authentication/implementation.md).






