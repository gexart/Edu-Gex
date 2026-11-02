# ADR: Background work: Queues, Workflows, Durable Objects, Crons

- Status: Accepted
- Date: 2026-11-02

## Context

Bulk operations on 50k students (imports, report cards, notifications, promotion) cannot run inside a request. Limits (verified 2026-11-02, [Queues](https://developers.cloudflare.com/queues/platform/limits/), [Workflows](https://developers.cloudflare.com/workflows/reference/limits/), [DO](https://developers.cloudflare.com/durable-objects/platform/limits/)):

- Queues: 128 KB per message, batch ≤ 100, 5,000 msg/s per queue, 250 concurrent consumers, 15 min wall time and up to 5 min CPU per consumer invocation, retention ≤ 14 days, delay ≤ 24 h.
- Workflows: ≤ 10k steps (configurable to 25k), 1 MiB step result, 100 instance creations/s per workflow.
- DO: about 1,000 req/s soft per object; SQLite 10 GB per object.

## Decision

1. **Workflows orchestrate; Queues do the parallel work.** A Workflow owns a business job (for example, report cards for a year). Its steps compute the work list, write a `job` row plus `job_chunk` rows, `sendBatch` chunk messages, then wait for completion (`step.sleep` + poll `job`), and finalize. Workflows never loop over 50k items themselves, which keeps them far under the step limit.
2. **Chunking**: 200–500 records per message for DB-only work and 25 per message for PDF rendering (CPU-bound). Message payloads carry IDs, never PII. Large inputs (CSV) are staged in R2 and referenced by key.
3. **Idempotency**: each chunk has a deterministic `idempotencyKey` (`jobId:chunkIndex`). The consumer checks `job_chunk.status` in the same transaction as its writes. Re-delivery after a crash is a no-op.
4. **Retries**: exponential backoff via `msg.retry({ delaySeconds })`. `max_retries` is set per queue (see PLAN §7), and every queue has a DLQ. A DLQ consumer records failures to `job_chunk.error` and alerts, and the UI offers "retry failed chunks".
5. **Priority and fairness**: separate `q-send-urgent` and `q-send-bulk` queues. A `TenantBudget` DO enforces per-tenant concurrency for bulk jobs. Over-budget messages are retried with delay instead of blocking other tenants.
6. **Outbox**: domain events are written to `outbox` in the business transaction and relayed to Queues after commit, with a cron sweeper as a safety net. This gives at-least-once delivery without dual-write loss.
7. **Durable Objects** are used for:
   - Realtime rooms, sharded per section (`ClassRoom`), chat thread (`ChatRoom`) or bus route (`BusRoute`), using the WebSocket Hibernation API.
   - `JobProgress` per job, which aggregates chunk completions and pushes them to the UI.
   - `RateLimiter` per user/IP key and `TenantBudget` per school.
8. **Number series (receipts, admission numbers, TCs)**: a Postgres row lock (`UPDATE number_series SET next = next + 1 ... RETURNING`) inside the same transaction as the payment or ledger write. This is **gapless and transactional**, which a DO counter cannot guarantee if the DB transaction later rolls back. Load is about 10/s at peak, far below row-lock contention limits. DO counters are kept for non-financial, gap-tolerant sequences such as queue tokens and visitor slips.
9. **Crons only enqueue.** They never perform bulk work inline.

## Consequences

- Job state lives in Postgres (`job`, `job_chunk`), so progress survives Worker restarts and is queryable for the UI and DLQ monitor.
- Every consumer must be written as idempotent upsert logic. A shared `withChunk()` helper enforces this, and a test harness replays each chunk twice.
