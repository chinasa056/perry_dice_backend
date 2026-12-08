# Performance testing

Use `perf/k6/` scripts against a disposable non-production target with explicit rate and duration. Start at low traffic; increase gradually and stop on error/latency thresholds. Capture k6 output plus service CPU, memory, event-loop lag, PostgreSQL pool/query, Redis latency and queue metrics. Test dependency slowdown and failure as well as steady state. Never point load tests at production without a separately approved plan. Results are valid only with workload, commit, environment and date recorded.
