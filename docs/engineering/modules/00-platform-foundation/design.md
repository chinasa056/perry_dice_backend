# Module 0: platform foundation design

## Goal

Provide validated configuration, safe application lifecycle, shared database/Redis/queue adapters, durable event-delivery primitives, security defaults, diagnostics and repeatable checks for a single modular monolith.

## Boundaries

Core infrastructure does not own business policies. Business modules own their data and events. PostgreSQL is authoritative; Redis and BullMQ are transport/coordination. Future payment, wallet, room, game and notification behavior is out of scope.

## Status

This design is the target. See `implementation.md` for actual status; do not infer completion from this document.
