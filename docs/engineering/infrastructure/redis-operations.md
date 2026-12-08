# Redis operations

Redis holds expiring coordination data, shared rate-limit counters and BullMQ transport/state. It is not a ledger, balance store or durable event authority. Use authentication, TLS where supported, network restrictions, bounded connect/command timeouts and a bounded reconnect policy. Readiness should fail when Redis is required to safely serve a route. Alert on memory, evictions, connection count, command latency, errors and queue age/depth. Namespace keys by application and environment; define TTLs and ownership.
