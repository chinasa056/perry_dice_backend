# Database standards

The Prisma schema and migrations are reviewed together. Never edit an already-applied migration. Prefer additive expand/contract changes; production migration application is a controlled release step and must not be destructive or automatic in application startup. Add constraints and indexes to encode invariants. Use bounded transactions and avoid remote calls inside transactions. Profile slow queries with sanitized plans and representative data. Financial operations require concurrency tests and database-enforced idempotency.
