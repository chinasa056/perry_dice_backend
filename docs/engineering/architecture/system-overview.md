# System overview

Perry Dice is a single NestJS modular monolith backed by PostgreSQL. One codebase can later run multiple HTTP or worker instances; modules are not independently deployed services. PostgreSQL is authoritative for durable business state. Redis is reserved for ephemeral coordination, throttling and background-job transport.

The current repository includes HTTP bootstrap, authentication, Prisma integration, request validation, a response envelope and OpenAPI documentation. The same code can run an HTTP role, worker role or combined local role; Redis, BullMQ and outbox delivery are shared infrastructure. Production observability and operational deployment remain incomplete. No 10-million-user capacity has been demonstrated.

```text
HTTP clients -> NestJS application -> business modules -> PostgreSQL
                                          |              -> transactional outbox
                                          +-> Redis / BullMQ (ephemeral coordination and jobs)
```

Critical state changes and their outbox records must commit in one PostgreSQL transaction. Redis delivery is at least once; consumers must deduplicate by stable event identity.
