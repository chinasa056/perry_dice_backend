# ADR-0001: Modular monolith

- **Status:** Accepted
- **Date:** 2026-12-07

## Context

Perry Dice needs strong financial invariants and real-time coordination, while the repository is an early NestJS application. Premature service boundaries would add network and operational failure modes before module ownership and workload are known.

## Decision

Keep one codebase and deployable application with explicit NestJS business modules, shared core infrastructure, and PostgreSQL as the durable authority. Runtime roles may later run different subsets of the same code. Redis and BullMQ are infrastructure, not business authorities.

## Consequences

Module APIs and persistence ownership must be explicit. Cross-module calls use exported contracts or committed domain events. Scaling and capacity claims require measurements. This decision excludes Kafka and microservices for the current foundation stage.
