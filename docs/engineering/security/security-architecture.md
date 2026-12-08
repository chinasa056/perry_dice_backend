# Security architecture

Assume public traffic is hostile and internal networks are not trusted by default. Validate configuration and request DTOs, use strict allow-lists, minimize secrets, redact credentials, and give each module the least access needed. TLS termination is required in deployment; trust forwarded headers only from configured proxies.

Current code contains account registration/login and JWT guards. These are existing functionality, not evidence of a complete authentication program. Token lifecycle, revocation, MFA, account recovery, abuse controls and production key rotation remain separate work. Never log passwords, tokens, cookies, authorization headers or database credentials.
