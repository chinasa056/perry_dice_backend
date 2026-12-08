# API security

Require HTTPS at the edge. Set explicit CORS origins per environment; do not use wildcard origins with credentials. Apply Helmet, strict DTO validation, JSON body limits, request timeouts, and shared Redis-backed request limits. Permit endpoint-specific tighter limits for sensitive operations. Do not trust client-supplied identity or forwarded headers without a trusted proxy boundary.

Return stable error codes and safe messages. Never return stack traces, SQL, Redis URLs, tokens, or configuration values. Correlation IDs are opaque and validated before use. Liveness must not reveal dependency credentials; readiness reports only dependency status needed to serve requests.
