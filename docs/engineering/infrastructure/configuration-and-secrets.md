# Configuration and secrets

Environment variables are validated at startup and exposed through typed configuration. `.env.example` contains names and safe placeholders only. Keep signing keys, database and Redis URLs, telemetry credentials and any future provider credentials in the deployment secret manager. Restrict access, audit reads, rotate on suspected exposure and document the rotation owner and overlap period. Do not print configuration values on failure.
