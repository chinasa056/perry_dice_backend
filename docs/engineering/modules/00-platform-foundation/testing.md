# Module 0: testing plan

Unit tests cover env validation, error mapping, middleware setup and deterministic lifecycle behavior. Integration tests use explicitly supplied `TEST_DATABASE_URL` and `TEST_REDIS_URL`; they may be skipped when those services are not provisioned but must never silently use development URLs. E2E tests cover health and safe errors. Outbox tests verify transactional rollback, retry and duplicate delivery. Concurrency tests use competing transactions and assert database invariants. No Docker or production credentials are permitted.

Current test locations are `test/unit/` and `test/e2e/`. A test database/Redis service and full integration suite are not yet provisioned.
