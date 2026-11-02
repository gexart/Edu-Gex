# Runbook: restore the database

Use this for data corruption or accidental mass deletion. For a bad deploy, roll back the code instead (DEPLOY.md §3).

1. **Freeze writes.** Turn on maintenance mode: set KV key `maintenance` to `1` (edge returns 503 for writes). Pause queue consumers: `wrangler queues consumer pause edugex-<queue>` for each queue.
2. **Pick the recovery point.** From the audit log, find the last good timestamp (UTC).
3. **Restore to a new project.** Supabase dashboard → Database → Backups → Point in Time → restore into a **new** project at that timestamp. Never restore over the live database.
4. **Verify.** Run the migrations against it (`pnpm --filter @edugex/db migrate`: it should report "Up to date"), then spot-check counts per school (students, payments, marks) against the audit log.
5. **Switch.** Point the primary Hyperdrive config at the restored host: `wrangler hyperdrive update <id> --origin-host <new-host> --origin-password <pw>`. Do the same for the replica config.
6. **Reconcile.** Payments captured by Razorpay after the recovery point are replayed by the reconciliation job (Finance → Reconciliation → Run now). Webhook events are idempotent.
7. **Unfreeze.** Resume the consumers, delete the `maintenance` key, and announce.
8. **Drill.** Repeat steps 3–4 on staging every quarter and record the time taken in `docs/LOAD-TEST.md`.
