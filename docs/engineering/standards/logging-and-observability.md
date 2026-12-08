# Logging and observability standards

Use structured Pino logs with a request correlation ID. Redact password, token, authorization, cookie and connection-string fields. Do not log full request/response bodies. Keep high-volume logs sampled or at an appropriate level. Metrics should use bounded-cardinality labels; never label by user ID, room ID or arbitrary URL. Trace inbound HTTP, Prisma/pg, Redis and BullMQ where instrumentations support them. Alerts should include an owner and a runbook.
