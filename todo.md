use events




# PERRY DICE — MODULE 1: IDENTITY AND AUTHENTICATION

## 1. YOUR ROLE

Act as a senior backend engineer implementing the Identity and Authentication module for Perry Dice.

This is a real-money, real-time multiplayer dice gaming platform. Authentication must be designed with strong security, correctness, reliability, and future scalability in mind.

You are working in an existing NestJS + TypeScript + PostgreSQL + Prisma 7 application.

The project has completed Module 0: Platform Foundation. Module 0 has been implemented and its tests pass.

Your task is to implement Module 1 without damaging, duplicating, or unnecessarily changing the existing foundation.

## 2. NON-NEGOTIABLE PROJECT DECISIONS

These decisions are already made. Do not change them.

- Architecture: Modular monolith.
- Backend framework: NestJS.
- Language: TypeScript.
- Database: PostgreSQL.
- ORM: Prisma 7.
- Docker: Not used. Do not introduce Docker, Docker Compose, Testcontainers, or container-dependent workflows.
- Redis: Reuse the infrastructure already established in Module 0.
- Background processing: Reuse the existing queue infrastructure where appropriate.
- No microservices.
- No Kafka.
- No unnecessary dependencies or premature abstractions.
- Follow the actual conventions established in Module 0.
- Preserve existing working code and configuration.

Do not migrate the application to another framework, ORM, architecture, or database.

## 3. REGISTRATION PRODUCT REQUIREMENTS

Every user must provide the following information during registration:

1. Email address — required.
2. Phone number — required.
3. Password — required.

### Email and phone verification rules

- Email must be unique.
- Phone number must be unique.
- Email must be verified using an OTP sent to the supplied email address.
- Phone number is collected but is NOT verified during registration.
- Do not implement phone OTP.
- Do not implement phone verification workflows.
- Do not require phone verification for account activation.

### Explicitly excluded

Do not collect or implement:

- Date of birth.
- Age declaration.
- Age verification.
- BVN verification.
- NIN verification.
- KYC.
- Responsible gaming limits.
- Payment information.
- Wallet functionality.

Age verification will be implemented later as a separate product/compliance requirement.

### Registration lifecycle

A newly registered user must initially have:

PENDING_VERIFICATION

After successful email OTP verification, the account becomes:

ACTIVE

Only active accounts can authenticate successfully.

Do not automatically activate an account immediately after registration.

## 4. FIRST TASK: INSPECT THE EXISTING REPOSITORY

Before writing or modifying code, inspect the entire relevant repository.

Examine:

- Existing project structure.
- NestJS module registration.
- Prisma 7 configuration.
- Existing Prisma schema and migration history.
- Database service and transaction conventions.
- Redis infrastructure.
- Configuration and environment validation.
- Logging and error handling.
- Global guards, interceptors, filters, and middleware.
- Existing security and rate-limiting infrastructure.
- Existing testing setup.
- Existing documentation under docs/engineering/.
- Existing CI configuration.

Determine which existing services can be reused.

Do not recreate existing infrastructure just because you would normally implement it differently.

### Inspection deliverable

Before implementing anything, report:

1. Existing architecture and conventions.
2. Existing infrastructure relevant to authentication.
3. Missing components.
4. Proposed Module 1 structure.
5. Required dependencies, if any, and why they are necessary.
6. Database changes required.
7. Email delivery integration options and what is currently configured.
8. Security considerations.
9. Proposed implementation stages.

Then STOP and wait for approval.

Do not begin implementation until the inspection report has been reviewed and approved.

## 5. MODULE STRUCTURE AND RESPONSIBILITIES

Create an authentication module under the existing modules directory.

Follow the actual project conventions rather than forcing a predetermined folder structure.

The module should have clear responsibilities:

- Registration.
- Email OTP generation and verification.
- Login.
- Access token generation and validation.
- Refresh token rotation.
- Session management.
- Logout.
- Logout from all devices.
- Password reset.
- Password change.
- Current authenticated user.
- Session revocation.
- Authentication-related audit events.

Keep responsibilities separated where doing so improves clarity.

Avoid unnecessary classes, empty folders, excessive interfaces, and abstractions that do not solve an actual problem.

Other business modules must not directly manipulate authentication tables.

Expose the necessary authenticated user context and module interfaces for future modules.

## 6. DATABASE DESIGN

Inspect the existing schema before proposing changes.

Implement the necessary database models.

### A. User

Create or extend the user model with the following information:

- id: UUID primary key.
- fullName: string required
- email: Required and unique.
- phone: Required and unique.
- passwordHash: Required.
- status: PENDING_VERIFICATION, ACTIVE, SUSPENDED, CLOSED.
- emailVerifiedAt: Nullable timestamp.
- phoneVerifiedAt: Nullable timestamp, reserved for future use; do not implement phone verification.
- createdAt.
- updatedAt.

Additional fields should only be introduced where justified by existing project conventions or an actual requirement.

Normalize email consistently before persistence.

Normalize phone numbers into E.164 format before persistence. Use an appropriate library if necessary, and do not assume all phone numbers are Nigerian.

Enforce uniqueness at the database level.

Handle concurrent registration attempts correctly. Application-level checks alone are insufficient.

Do not reveal whether an email or phone number is already registered through unnecessarily detailed public errors.

### B. Authentication sessions

Create a persistent session model.

Suggested fields:

- id: UUID.
- userId.
- refreshTokenHash.
- tokenFamilyId or equivalent session-family identifier.
- deviceInfo: Nullable, sanitized.
- ipAddress: Nullable, subject to privacy and retention decisions.
- expiresAt.
- revokedAt: Nullable.
- createdAt.
- updatedAt.

Requirements:

- Store refresh-token hashes, never raw refresh tokens.
- Support multiple devices.
- Support individual session revocation.
- Support revoking all sessions belonging to a user.
- Track token rotation.
- Detect refresh-token reuse.
- Ensure a revoked session cannot be refreshed.
- Ensure expired sessions cannot be refreshed.

Design token rotation so simultaneous refresh requests cannot both successfully rotate the same token.

Use database transactions and appropriate conditional updates or locking.

Do not rely on an application-level check followed by an unprotected update.

### C. OTP challenges

Create a persistent OTP challenge model.

Suggested fields:

- id: UUID.
- userId: Nullable where needed for recovery flows.
- destination.
- purpose.
- codeHash.
- expiresAt.
- consumedAt: Nullable.
- attemptCount.
- createdAt.

Support these purposes:

- EMAIL_VERIFICATION.
- PASSWORD_RESET.

Requirements:

- Generate OTPs using a cryptographically secure random generator.
- Use a six-digit numeric OTP
- Store only a secure hash of the OTP.
- Never store plaintext OTPs.
- Set a five-minute default expiry
- Make OTPs single-use.
- Limit verification attempts.
- Apply resend cooldowns.
- Invalidate or supersede previous challenges when a new challenge is issued.
- Prevent concurrent requests from consuming the same OTP more than once.
- Do not reveal OTPs in production API responses or logs.

OTP verification must be atomic.

The database must be the authoritative source for whether a challenge is valid, expired, consumed, or superseded.

Use appropriate indexes and constraints.

Do not introduce unnecessary tables.

## 7. PASSWORD SECURITY

Use Argon2id for password hashing.

Before adding a dependency, inspect whether the project already has an approved password hashing implementation.

Requirements:

- Never store plaintext passwords.
- Never log passwords.
- Never return password hashes in API responses.
- Use secure password verification.
- Apply a sensible minimum password length and documented password policy.
- Avoid arbitrary complexity rules that encourage predictable passwords.
- Ensure password reset invalidates existing refresh sessions.
- Ensure password change invalidates existing sessions according to the agreed session policy.

Do not create custom cryptographic algorithms.

## 8. TOKEN AND SESSION SECURITY

Implement:

### Access tokens

- Short-lived JWT access tokens.
- Initial default lifetime: 10–15 minutes.
- Configurable expiry.
- Signed using a strong secret or key configuration already supported by Module 0.
- Validate signature, issuer, audience where configured, expiry, and relevant claims.
- Do not put sensitive personal information in JWT payloads.
- Include the user identifier and only the claims required by the application.

### Refresh tokens

Use opaque, cryptographically random refresh tokens.

- Generate them using a secure random generator.
- Store only their hashes.
- Rotate on every successful refresh.
- Revoke or invalidate the previous token atomically.
- Detect reuse of an already rotated token.
- On reuse detection, revoke the affected session/token family.
- Prevent expired or revoked refresh tokens from being reused.

Do not use long-lived access tokens as a substitute for refresh sessions.

### Browser token handling

The product is a browser-based application.

Prefer a Secure, HttpOnly refresh-token cookie in production, with an appropriate SameSite policy.

If cookie-based refresh is implemented:

- Protect refresh and logout operations against CSRF.
- Validate allowed origins.
- Require HTTPS in production.
- Do not expose refresh tokens to frontend JavaScript.
- Never put refresh tokens in localStorage.
- Do not log cookie contents.

Document the expected frontend integration contract.

Do not silently implement an insecure fallback.

## 9. EMAIL OTP DELIVERY

Email delivery is required for registration verification and password reset.

First inspect whether Module 0 or the existing project already provides an email delivery integration.

If one exists, reuse it.

If none exists:

- Design a notification module to handle email delivery and in-app notification within the project's conventions using resend.
- Keep the provider implementation separate from OTP business logic.
- Use validated environment configuration.
- Do not hardcode credentials.
- Do not invent a provider account or API credentials.
- Do not pretend emails were sent when delivery has not been configured.

For local development and automated tests, provide a safe development/testing mechanism to retrieve or inspect OTPs without weakening production security.

Never expose OTPs in production responses.

Email delivery failure must not silently mark an account as verified.

Handle delivery failures consistently, including retry behavior where appropriate.

If the existing queue infrastructure is suitable, use it for email delivery.

Document provider setup and required environment variables.

## 10. REQUIRED API ENDPOINTS

Implement the following endpoints using existing API conventions.

### Registration and verification

POST /auth/register

Accept:

- email
- phone
- password

Behavior:

- Validate and normalize input.
- Create a pending user.
- Generate and persist an email verification OTP.
- Initiate email delivery.
- Return a safe response.
- Do not return password hashes or OTPs.
- Do not issue an authenticated session before verification.

POST /auth/verify-otp

Accept:

- email
- otp

Behavior:

- Validate the OTP.
- Ensure it belongs to the correct purpose and identity.
- Ensure it has not expired or been consumed.
- Consume it atomically.
- Activate the account.
- Record email verification time.
- Handle duplicate or concurrent verification safely.

POST /auth/resend-otp

Accept:

- email

Behavior:

- Resend an email verification OTP for an eligible pending account.
- Enforce cooldown and rate limits.
- Invalidate or supersede the previous challenge.
- Avoid account enumeration.

### Login and sessions

POST /auth/login

Accept:

- email
- password

Behavior:

- Authenticate credentials.
- Reject pending, suspended, closed, or otherwise ineligible accounts.
- Create a session.
- Issue an access token.
- Issue a refresh token using the approved transport.
- Record the security event.

POST /auth/refresh

Behavior:

- Validate the refresh token.
- Rotate it atomically.
- Detect reuse.
- Return a new access token.
- Update the refresh-token transport securely.

POST /auth/logout

Behavior:

- Revoke the current session.
- Clear the refresh cookie if cookie-based transport is used.
- Ensure the revoked session cannot be refreshed.

POST /auth/logout-all

Behavior:

- Revoke all active sessions for the authenticated user.

GET /auth/me

Behavior:

- Return the authenticated user's safe account information.
- Never expose password hashes, OTP information, or token material.

GET /auth/sessions

Behavior:

- Return the authenticated user's active sessions.
- Do not expose refresh-token hashes.

DELETE /auth/sessions/:sessionId

Behavior:

- Revoke the specified session.
- Ensure users can only revoke sessions belonging to their own account.

### Password recovery

POST /auth/forgot-password

Accept:

- email

Behavior:

- Return a generic response whether the account exists or not.
- Only issue a reset challenge for an eligible verified email.
- Apply rate limits.
- Do not expose account existence.

POST /auth/reset-password

Accept:

- email
- otp
- newPassword

Behavior:

- Verify the password-reset challenge.
- Consume it atomically.
- Update the password hash.
- Revoke all existing sessions.
- Record the security event.

POST /auth/change-password

Accept:

- currentPassword
- newPassword

Behavior:

- Require authentication.
- Verify the current password.
- Update the password securely.
- Revoke other sessions, and define/document the behavior of the current session.

Do not allow password-reset OTPs to be used for email verification or vice versa.

## 11. AUTHENTICATION GUARD AND USER CONTEXT

Implement the authentication guard using the existing NestJS security conventions.

Requirements:

- Validate access tokens.
- Reject expired or malformed tokens.
- Reject invalid signatures.
- Reject requests from ineligible accounts.
- Populate a typed authenticated-user context.
- Provide a clean decorator or equivalent for retrieving the authenticated user.
- Ensure protected endpoints cannot be accessed without valid authentication.

Do not confuse authentication with authorization.

Do not introduce a large RBAC implementation in this module. Detailed admin roles and permissions will be handled separately.

Use explicit public-route metadata or the existing equivalent for public authentication endpoints.

Be careful that public routes do not accidentally bypass unrelated global security protections.

## 12. RATE LIMITING AND ABUSE PREVENTION

Reuse Module 0's distributed rate-limiting infrastructure.

Do not introduce a second rate-limiting system.

Apply appropriately strict limits to:

- Registration.
- Login.
- OTP verification.
- OTP resend.
- Forgot password.
- Password reset.
- Refresh.

Consider both IP-based and destination/account-based limits where appropriate.

Ensure limits work across multiple application instances.

Use generic responses and safe error messages.

Do not permanently lock legitimate users out because of a small number of failed attempts.

Do not create unbounded local-memory fallbacks if Redis is unavailable.

Follow Module 0's documented infrastructure-failure policy.

## 13. ERROR HANDLING

Reuse the global exception handling implemented in Module 0.

Use the established API error format.

Ensure:

- Invalid input produces appropriate validation errors.
- Invalid credentials produce generic authentication errors.
- Expired OTPs are rejected.
- Reused OTPs are rejected.
- Revoked sessions are rejected.
- Expired refresh tokens are rejected.
- Infrastructure errors do not leak internal details.
- Unexpected errors are logged with correlation identifiers.
- Secrets and credential material are never included in logs.

Do not swallow errors.

Do not introduce inconsistent response formats.

## 14. AUDIT AND SECURITY EVENTS

Record important authentication-related security events using the existing audit/logging foundation.

Examples:

- Registration initiated.
- Email verified.
- Login succeeded.
- Login failed.
- Refresh token rotated.
- Refresh-token reuse detected.
- Session revoked.
- Logout all.
- Password reset requested.
- Password reset completed.
- Password changed.

Do not log passwords, OTPs, raw tokens, hashes, or sensitive cookie contents.

Avoid logging excessive information.

If an existing audit system is not suitable for security events, explain the gap before introducing a new persistence mechanism.

## 15. TRANSACTIONAL CORRECTNESS

Authentication is security-sensitive and must be correct under concurrent requests.

Use database transactions and appropriate constraints for:

- Registration uniqueness.
- OTP consumption.
- Account activation.
- Refresh token rotation.
- Refresh-token reuse handling.
- Password reset and session revocation.

Do not perform external email delivery inside a long-running database transaction.

Where database state and background delivery must be coordinated, reuse the existing Module 0 outbox/queue foundation if appropriate.

Avoid duplicate emails and duplicate challenge issuance where practical.

All operations that can be retried must be designed safely.

## 16. TESTING REQUIREMENTS

Implement comprehensive automated tests using the existing testing conventions.

Do not use Docker or Testcontainers.

Use the existing local/managed PostgreSQL and Redis test infrastructure.

### Registration tests

- Successful registration.
- Missing email.
- Missing phone.
- Missing password.
- Invalid email.
- Invalid phone.
- Duplicate email.
- Duplicate phone.
- Concurrent duplicate registration.
- Password is hashed.
- Account remains pending before verification.
- No session is issued before verification.

### OTP tests

- Correct OTP.
- Incorrect OTP.
- Expired OTP.
- Reused OTP.
- Wrong OTP purpose.
- Superseded OTP.
- Maximum attempts reached.
- Resend cooldown.
- Concurrent OTP verification.
- Email delivery failure.

### Login tests

- Successful login.
- Incorrect password.
- Unknown email.
- Pending account.
- Suspended account.
- Closed account.
- Session creation.
- Safe error responses.

### Token tests

- Valid access token.
- Expired access token.
- Invalid signature.
- Invalid claims.
- Successful refresh.
- Refresh rotation.
- Expired refresh token.
- Revoked refresh token.
- Reuse detection.
- Concurrent refresh attempts.
- Session-family revocation.

### Session tests

- Logout current session.
- Logout all sessions.
- List active sessions.
- Revoke one session.
- Prevent cross-user session revocation.
- Revoked sessions cannot refresh.

### Password tests

- Password hashing.
- Password verification.
- Wrong current password.
- Successful password change.
- Successful password reset.
- Password reset invalidates sessions.
- Password reset OTP cannot be reused.

### Security tests

- Authentication guard blocks unauthenticated requests.
- Protected routes reject invalid tokens.
- Suspended users cannot authenticate.
- Rate limits work.
- Account enumeration is mitigated.
- No secrets appear in responses or logs.
- Cookie and CSRF behavior is correct if cookies are used.

Test actual database behavior where necessary. Do not mock away the concurrency and transaction guarantees we need to prove.

## 17. PERFORMANCE AND SCALABILITY

Perry Dice has a long-term architectural target of up to 10 million concurrent users.

This is an architectural ambition, not an established capacity claim.

Design authentication so it can scale horizontally.

Requirements:

- No in-memory session source of truth.
- No process-local authentication state.
- No reliance on sticky sessions.
- Distributed rate limiting.
- Indexed database queries.
- Bounded database operations.
- Appropriate connection-pool usage.
- Avoid unnecessary database queries on every request.
- Avoid blocking CPU-heavy work on the event loop.
- Keep access-token verification efficient.
- Avoid unbounded background jobs.

Do not claim the authentication module supports 10 million concurrent users without measured evidence.

Provide appropriate performance tests or k6 scaffolding for:

- Registration.
- Login.
- Access-token validation.
- Refresh.
- OTP verification.

Do not perform unrealistic load tests against production services.

## 18. DOCUMENTATION

Update the existing documentation structure

Record Module 1's actual completion status and the next recommended module.

Do not claim something is implemented unless it has actually been implemented and verified.

## 19. IMPLEMENTATION PROCESS

### Stage 1 — Authentication design and database

- Finalize the module design.
- Add the required Prisma models.
- Create and validate migrations.
- Confirm Prisma 7 compatibility.
- Add database constraints and indexes.
- Test migration behavior.

### Stage 2 — Registration and email verification

- Implement registration.
- Implement OTP generation and persistence.
- Implement email delivery integration.
- Implement OTP verification and account activation.
- Implement resend behavior.
- Test concurrency and error cases.

### Stage 3 — Login, tokens and sessions

- Implement password hashing and verification.
- Implement login.
- Implement access tokens.
- Implement refresh-token sessions and rotation.
- Implement reuse detection.
- Implement logout and session management.
- Implement authentication guards and user context.

### Stage 4 — Password management

- Implement forgot password.
- Implement password reset.
- Implement authenticated password change.
- Implement session invalidation.
- Test all recovery and security flows.

### Stage 5 — Hardening and verification

- Complete rate limiting.
- Complete audit/security events.
- Review error handling and secret redaction.
- Run unit, integration and E2E tests.
- Run linting, formatting, type checks and production build.
- Review database indexes and query behavior.
- Run appropriate performance tests.
- Review all security-sensitive code.
- Complete documentation.

## 20. COMPLETION CRITERIA

Module 1 is complete only when:

- Users can register with required email, phone and password.
- Email verification works.
- Phone verification is not required.
- Unverified users cannot log in.
- Verified users can log in.
- Passwords are securely hashed.
- Access tokens work.
- Refresh-token rotation works.
- Refresh-token reuse is detected and handled.
- Users can log out.
- Users can revoke individual sessions.
- Users can log out of all devices.
- Password recovery works securely.
- Password changes work securely.
- Protected routes enforce authentication.
- Authentication endpoints have appropriate distributed rate limits.
- Security events are recorded safely.
- Concurrent operations behave correctly.
- Automated tests pass.
- Prisma 7 migrations and queries work.
- Documentation is complete and accurate.
- Existing Module 0 tests still pass.
- No Docker, microservices, Kafka, wallet, payment, age-gate or game functionality has been introduced.

## 21. FINAL REPORT

When complete, provide:

1. Summary of implementation.
2. Files created.
3. Files modified.
4. Database models and migrations.
5. Dependencies added and why.
6. API endpoints implemented.
7. Environment variables required.
8. Email provider configuration instructions.
9. Security mechanisms implemented.
10. Tests executed and their actual results.
11. Performance test results, if executed.
12. Outstanding issues and risks.
13. Deferred features.
14. Confirmation that Module 0 remains functional.
15. Recommended next module.

Be precise. Do not claim tests passed unless you actually ran them.

Remember: Perry Dice handles real money. Authentication failures can lead to account takeover and financial loss. Security and correctness take priority over implementation speed.


