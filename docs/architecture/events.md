# Events and workers

Business writes record outbox events in the same transaction. Workers use
bounded batches, retries with backoff, idempotent consumer behavior, and
`FOR UPDATE SKIP LOCKED` when polling concurrently. Projects runs two periodic
jobs in one worker process. It polls the outbox every two seconds and performs
attachment cleanup every five minutes. Its health check monitors both jobs.
