# Testing standards

Unit tests isolate use-case behavior. Integration tests use explicitly configured PostgreSQL/Redis endpoints and a dedicated test namespace/database; they never fall back to development or production credentials. E2E tests exercise the HTTP application. Clean only resources created by the test. Do not require Docker, production accounts or real payment providers. Test validation, safe errors, shutdown, transaction rollback, duplicate event handling and concurrent invariants. Record external services required by each command.
