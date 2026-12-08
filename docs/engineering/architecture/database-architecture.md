# Database architecture

PostgreSQL is the source of truth for durable state, including any future financial ledger. Redis is never authoritative for balances. Prisma ORM 7 uses the PostgreSQL driver adapter and the root `prisma.config.ts`; keep the URL in Prisma config, not in the schema datasource block.

The current schema contains the existing `User` model. New tables require an owning module, reviewed migration, indexes and constraints. Financial writes must use database transactions with explicit isolation/locking appropriate to the invariant. Keep transactions short; never call remote services while holding one open.

The Node `pg` pool is configured in the adapter. Budget total connections across all application replicas and worker roles against the database limit, reserving capacity for migrations and operations. Production pool sizing and timeout values remain deployment decisions and must be load-tested.
