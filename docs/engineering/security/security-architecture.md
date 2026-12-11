# Security architecture

Assume public traffic is hostile and internal networks are not trusted by default. Validate configuration and request DTOs, use strict allow-lists, minimize secrets, redact credentials, and give each module the least access needed. TLS termination is required in deployment; trust forwarded headers only from configured proxies.

Module 1 now implements email-verified accounts, Argon2id passwords, short-lived JWT access tokens, rotating refresh sessions, session revocation, password recovery, and distributed authentication throttles. PostgreSQL/Redis concurrency, migration execution, email delivery, and production browser behavior still require environment-backed verification; see the Module 1 implementation handoff. Key rotation procedures, MFA, account recovery hardening beyond the implemented OTP flow, and deployed capacity evidence remain future work. Never log passwords, OTPs, tokens, cookies, authorization headers or database credentials.
