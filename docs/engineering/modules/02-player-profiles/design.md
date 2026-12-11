# Module 2: Player profiles

## Responsibilities and boundaries

The profiles module owns player-facing `displayName` and `avatarColour`, reads a safe authenticated account profile, and publishes public game identity through a service interface. Module 1 continues to own email, phone, password, verification, status, sessions, tokens, and recovery. This module does not implement account administration, suspension, KYC, age verification, or responsible gaming.

## Data model

Profile fields live on the existing `users` row: nullable `display_name` and nullable `avatar_colour`. There is no separate profile table. Display names are not unique. Avatar colours are nullable palette keys: `slate`, `red`, `orange`, `amber`, `emerald`, `teal`, `blue`, `indigo`, `violet`, and `pink`.

## API contracts

All paths use the `/api` prefix and the existing response envelope.

| Method and path             | Access                | Behavior                                                                                                                   |
| --------------------------- | --------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `GET /users/me`             | Bearer authentication | Returns id, display name, avatar colour, registration full name, email, phone, email verification time, and creation time. |
| `PATCH /users/me`           | Bearer authentication | Accepts one or both of `displayName` and `avatarColour`. `avatarColour: null` clears the colour. Empty patches fail.       |
| `GET /users/:userId/public` | Public                | UUID-validated lookup returning only id, display name, and avatar colour for active accounts.                              |

Missing or inactive owner records are unauthorized. Missing, suspended, closed, or pending public profiles return the same not-found response. Public endpoints do not reveal contact or authentication data.

## Validation and security

Display names are trimmed, must contain 2–30 Unicode code points, and reject angle brackets and control characters. They remain non-unique and support Unicode names. Avatar values must use the fixed palette. The global validation pipe rejects unknown fields, preventing mass assignment. Self-service writes use only the authenticated subject from Module 1 and constrain updates to active accounts. Explicit Prisma selections keep secrets out of responses. Frontends must render display names as text.

## Dependencies and future integration

The controller reuses the global JWT guard and `CurrentUser` decorator; the service uses the shared Prisma service. Future room, lobby, activity, and real-time modules should consume the exported `ProfileService` interface rather than issuing profile Prisma queries themselves. No additional infrastructure or dependencies are needed.
