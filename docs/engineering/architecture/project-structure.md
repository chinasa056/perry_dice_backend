# Project structure

```text
src/
  main.ts, app.module.ts, configure-app.ts
  core/       application configuration and shared infrastructure adapters
  shared/     small stable contracts, decorators and utilities
  modules/    business modules (currently auth)
  common/     testing helpers only
prisma/       schema, migrations and Prisma 7 CLI configuration
test/         unit, integration and e2e suites
docs/engineering/
perf/k6/      repeatable load-test scripts
```

Use `src/core/config`, `database`, `redis`, `queues`, `events`, `security`, `health`, `logging`, `filters`, `interceptors`, `guards`, and `middleware` according to ownership. Do not add empty planned business modules. A business module should own its controller, service, repository, types, errors and interfaces as the feature warrants. Tests are grouped by scope, not by deployment component.
