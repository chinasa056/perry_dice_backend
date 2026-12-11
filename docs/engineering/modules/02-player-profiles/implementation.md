# Module 2 implementation

`ProfileModule` is registered in the application and provides `ProfileController` and exported `ProfileService`. The controller implements the three profile endpoints using the existing JWT guard, authenticated-user decorator, global validation, response envelope, and UUID pipe.

The service performs explicit-column reads, uses an active-account filter for writes and public reads, and constructs the update object from only the two permitted keys. Single-row update semantics are used without an unnecessary transaction. Public lookup returns only game identity.

The Prisma schema adds nullable `displayName` and `avatarColour` fields mapped to `display_name` and `avatar_colour`. Migration `20261210120000_player_profiles` adds nullable text columns to the Module 1 `users` table. No dependencies or environment settings were added.

Commands: `npm run db:validate`, `npm run db:generate`, `npm run test:unit -- --runInBand`, `npm run typecheck`, and `npm run build`. Applying the migration requires the configured PostgreSQL database and is a deliberate deployment step (`npm run db:migrate` for development or `npm run db:deploy` for deployment).
