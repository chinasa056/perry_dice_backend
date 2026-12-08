# Coding standards

Use strict TypeScript types at boundaries. Keep controllers thin; put use-case rules in services and persistence behind module-owned repositories when complexity warrants. Avoid circular imports and broad exports. Configuration enters through validated typed providers, never ad hoc environment reads in business services. Make retries, timeouts and concurrency explicit. Async failures must propagate to a handler or be logged with context and rethrown. Use lint and formatting checks before review.
