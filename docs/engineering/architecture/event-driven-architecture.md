# Event-driven architecture

Modules own domain event names and payload versions. An event represents a fact committed by its owning module. Never rely on an in-memory event bus or a post-commit Redis publish for a critical fact.

The transactional outbox pattern writes business state and an outbox row in the same PostgreSQL transaction. The platform dispatcher claims pending rows, enqueues them with stable BullMQ job IDs, and marks them `PUBLISHED` after enqueue succeeds. This records queue publication, not completion by a consumer. A crash can occur after enqueue and before updating PostgreSQL, so consumers must be idempotent and persist deduplication with their state change. Dispatch failures retry with bounded exponential backoff and then move to `FAILED`; logs and metrics expose failures. Alert delivery and business consumers are not implemented yet. Kafka is not part of this design.

The platform outbox writer, dispatcher and migrations are implemented. Automated database integration tests and runtime dispatch checks still require configured disposable PostgreSQL and Redis services. Concrete domain events, consumers, alert delivery and load evidence are deferred.
