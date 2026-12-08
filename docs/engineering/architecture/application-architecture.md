# Application architecture

The backend is a modular monolith with three source boundaries: `core` owns application-wide infrastructure, `shared` contains small framework-independent contracts, and `modules` owns business capabilities. `auth` is the only current business module. Prisma schema and migrations remain in the repository-level `prisma/` directory.

## Dependency rules

1. Business modules may depend on their own implementation and explicitly exported contracts from another module.
2. `shared` must not import business modules or infrastructure.
3. `core` may provide infrastructure ports/adapters but must not depend on business modules.
4. Avoid `forwardRef`; resolve cycles by extracting a contract or event.
5. Keep Nest module exports narrow. Do not import another module's private repository or database model directly.

Within a mature module, use `*.module.ts`, `*.controller.ts`, `*.service.ts`, `*.repository.ts`, `*.types.ts`, `*.errors.ts`, and `interfaces/` as needed. Add files when responsibility exists; do not scaffold empty business modules. Controllers handle transport, services enforce use-case invariants, repositories own persistence, and domain events describe committed facts.
