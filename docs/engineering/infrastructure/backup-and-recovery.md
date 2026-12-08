# Backup and recovery

PostgreSQL backup, point-in-time recovery, retention, encryption and restore drills are deployment responsibilities and are not configured by this repository. Define RPO/RTO with the service owner, store backups separately from the primary database, encrypt them, restrict access, and regularly test restores. Redis recovery is workload-specific: rebuild ephemeral limits; recover queued work only according to BullMQ persistence and event outbox state. The PostgreSQL outbox remains the recovery source for critical event delivery.
