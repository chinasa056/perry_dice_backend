# Threat model

## Assets

Credentials and tokens, account data, future balances and game outcomes, database integrity, service availability, and signing keys.

## Threats and controls

| Threat                            | Foundation control                                                                            |
| --------------------------------- | --------------------------------------------------------------------------------------------- |
| Credential/token disclosure       | TLS, strict log redaction, secret manager, short-lived credentials                            |
| Injection or mass assignment      | DTO validation, parameterized ORM, request size limits                                        |
| Brute force / resource exhaustion | Shared Redis-backed rate limits, bounded concurrency and timeouts                             |
| Duplicate or lost financial event | PostgreSQL transaction plus outbox; idempotent consumers                                      |
| Unauthorized operations           | Module authorization policies and auditable access; existing JWT support needs further review |
| Dependency compromise             | Lockfile installs, vulnerability checks and reviewed upgrades                                 |

Threat review must be repeated when wallet, payment, real-time game or admin capabilities are introduced. This is a starting model, not a formal security assessment.
