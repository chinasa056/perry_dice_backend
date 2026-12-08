# Capacity planning

The 10-million concurrent-user number is a goal only. There is no evidence this codebase or any deployment supports it today. Capacity plans must state workload mix, connection duration, geographic distribution, target SLOs, data retention and dependency budgets. Load test incrementally, find saturation points, and remeasure after architectural changes. Do not extrapolate from a single-process benchmark to a distributed service.
