# Technology decisions

| Choice                                               | Reason                                                  | Status                                                                                  |
| ---------------------------------------------------- | ------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| NestJS modular monolith                              | Explicit module boundaries in one deployable codebase   | Adopted                                                                                 |
| PostgreSQL                                           | Authoritative durable state and transaction boundary    | Adopted                                                                                 |
| Prisma ORM 7 + `@prisma/adapter-pg`                  | Existing v7 setup; URL belongs in `prisma.config.ts`    | Adopted                                                                                 |
| Redis + BullMQ                                       | Shared ephemeral coordination and initial job transport | Implemented foundation; no business workers yet                                         |
| Transactional outbox                                 | Prevent loss of committed critical events               | Schema, transaction writer and dispatcher implemented; not yet load-tested              |
| Pino, OpenTelemetry, `@prometheus-io/client` metrics | Structured logs, traces and metrics                     | Instrumentation and scrape foundation implemented; collector/dashboards not provisioned |
| k6                                                   | Scriptable HTTP performance experiments                 | Baseline script implemented; no capacity results                                        |

No decision authorizes microservices, Kafka, speculative sharding, multi-region data, or an unsupported capacity claim.
