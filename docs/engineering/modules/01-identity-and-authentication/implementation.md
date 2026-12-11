# Module 1: identity and authentication

## Status

**Implementation present; database-backed verification remains pending.** Auth routes, models, migration, delivery configuration, session handling, and unit coverage are in place. The dedicated PostgreSQL and Redis test URLs were not configured in this workspace, so migration execution, transactional concurrency tests, integration tests, and e2e tests have not been verified.

## Implemented behavior

- Registration requires full name, email, international phone number, and a 12–128 character password. Email is lowercased; phone numbers are validated and stored in E.164. New users remain `PENDING_VERIFICATION` until email verification.
- Email verification and password reset use separate six-digit OTP purposes. OTPs expire after five minutes, are HMAC-hashed with the configured JWT secret, allow at most five wrong attempts, and are consumed in a database transaction. Resend cooldown is one minute.
- Passwords use Argon2id. New password inputs are bounded to 1,024 UTF-8 bytes.
- Access JWTs expire using `JWT_EXPIRES_IN` (15 minutes by default), include only `sub` and `sid`, and validate issuer, audience, account eligibility, and active session state.
- Refresh tokens are random opaque values. Only SHA-256 hashes are stored. Each rotation preserves the old token row as rotated so reuse can revoke the full family. Session changes and OTP consumption use database transactions and conditional updates.
- Login sets the refresh token in an HttpOnly, SameSite=Strict cookie scoped to `/api/auth`; production adds Secure. Login, refresh, and logout require an allowed `Origin`. Access tokens are returned in the response and should be kept in frontend memory.
- Password reset revokes all sessions. Password change revokes every other session and keeps the current session active. Individual session listing and revocation are scoped to the authenticated user.
- Auth-specific IP throttles reuse the global Redis throttler. Destination limits use the existing Redis service with atomic counter/expiry operations. Redis failures do not fall back to process memory.
- Security events are persisted in `auth_security_events`; credential and token material is not recorded.

## API routes

All routes are under the global `/api` prefix:

`POST /auth/register`, `/auth/verify-otp`, `/auth/resend-otp`, `/auth/login`, `/auth/refresh`, `/auth/logout`, `/auth/logout-all`, `GET /auth/me`, `GET /auth/sessions`, `DELETE /auth/sessions/:sessionId`, `POST /auth/forgot-password`, `/auth/reset-password`, and `/auth/change-password`.

## Configuration and frontend contract

- `JWT_SECRET`: required existing secret; used for JWT signing and OTP HMAC.
- `JWT_EXPIRES_IN`: access token lifetime, default `15m`.
- `REFRESH_TOKEN_TTL_DAYS`: refresh session lifetime, default `30`.
- `RESEND_API_KEY` and `RESEND_FROM_EMAIL`: required in production. Register a verified sender with Resend before setting these secrets.
- `AUTH_EXPOSE_TEST_OTP`: default `false`; may be `true` only in development/test to return OTPs for local QA. Never enable in staging or production.
- `CORS_ORIGINS`: existing allow-list used for CORS and refresh/logout origin validation.

Frontend login should read the access token from the JSON response and retain it in memory. Send it as `Authorization: Bearer <accessToken>` for protected routes. Browser requests to login, refresh, and logout must include credentials and originate from an allow-listed origin. The refresh token is never returned in JSON or exposed to frontend JavaScript. On refresh, replace the in-memory access token. A refresh-token reuse event revokes its family, requiring login again.

## Migration and delivery notes

The migration intentionally refuses to proceed if the legacy `"User"` table contains rows: the old schema has no full name or phone, and the migration will not invent contact details. Before deploying to a populated database, produce and review a data migration plan for those accounts, then update the migration accordingly. The existing outbox currently has no email-job consumer, so OTP delivery is synchronous through Resend after challenge persistence; provider failures return an error and supersede that challenge so a resend can be attempted. No gateway credentials or provider account are included.

## Verification and known gaps

Verified in this workspace: Prisma 7 schema validation and client generation; TypeScript typecheck; lint; all unit tests. The auth unit tests cover pending registration, E.164 normalization, Argon2id hashing, OTP activation, failed-attempt counting, and rejection before verification.

Not verified: applying the migration to PostgreSQL, concurrent registration/OTP/refresh behavior against PostgreSQL, Redis rate-limit behavior, email delivery, browser cookie behavior in a deployed HTTPS environment, or k6 performance results. No 10-million-user capacity claim is made.

Next recommended module: define and implement the separate age-gate and account-eligibility requirements from the PRD before enabling wallet or real-money play.
