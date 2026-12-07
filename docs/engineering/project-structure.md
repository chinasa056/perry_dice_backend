# Project structure

The source tree separates application-wide infrastructure (`core`), reusable contracts and helpers (`shared`), and business capabilities (`modules`). Implemented code currently includes the application bootstrap, authentication, Prisma database integration, global request handling, and API response contracts.

Planned capabilities and infrastructure folders are kept as empty placeholders until they have concrete responsibilities. Add a module's controller, service, repository, types, errors, interfaces, and module definition inside that module as the feature grows. Keep Prisma schema and migrations at the repository-level `prisma/` directory.

Automated tests live under `test/unit`, `test/integration`, `test/e2e`, and `test/performance`. Shared test helpers belong in `src/common/testing`.
