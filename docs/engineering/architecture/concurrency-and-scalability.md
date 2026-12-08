# Concurrency and scalability

The 10-million-concurrent-user figure is an aspiration, not an achieved or tested capacity. Scale horizontally only after establishing workload models and measurements. HTTP instances should be stateless; shared limits and coordination must use shared infrastructure rather than unbounded per-process maps.

Capacity work must measure request mix, p50/p95/p99 latency, error rate, CPU, memory, event-loop delay, PostgreSQL pool saturation, Redis latency and queue depth. Bound request size, network timeouts, DB pool size and worker concurrency. Use load shedding on dependency failure; do not retry unboundedly. WebSocket fanout, room ownership, matchmaking and multi-region design are deferred until their use cases exist.
