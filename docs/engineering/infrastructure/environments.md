# Environments

Support local development, automated tests, staging and production using the same validated configuration schema and environment-specific values. Test endpoints and credentials must be distinct from development. Staging should model production dependencies without containing production secrets. Production secrets are injected by the hosting secret manager; no hosting provider is prescribed here. Never commit `.env` files.
