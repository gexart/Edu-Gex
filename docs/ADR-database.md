# ADR: Primary database

- Status: Accepted (pending provider confirmation, see DECISIONS.md Q2)
- Date: 2026-11-02

## Context

One school with 50k students produces about 11M attendance rows/year (88M if period-wise rows were stored naively), about 20M audit rows, about 30M notification deliveries and about 1M ledger rows. The money, marks and stock paths need transactions across many tables. All compute runs on Cloudflare Workers.

Relevant limits (verified 2026-11-02):

- D1: 10 GB per database, 30 s per query, single writer per database ([docs](https://developers.cloudflare.com/d1/platform/limits/)).
- Hyperdrive: 25 configs per account, about 100 origin connections per config, 60 s max query, caches only read-only queries without STABLE/VOLATILE functions, default max_age 60 s ([limits](https://developers.cloudflare.com/hyperdrive/platform/limits/), [caching](https://developers.cloudflare.com/hyperdrive/concepts/query-caching/)).

## Decision

**PostgreSQL (managed, India region) accessed through Cloudflare Hyperdrive** is the system of record.

- Driver: `postgres` (postgres.js) with `nodejs_compat`, which is the driver Cloudflare documents for Hyperdrive.
- Three Hyperdrive configs:
  1. `HYPERDRIVE` → primary, **`--caching-disabled`**. All tenant traffic and all transactions use it.
  2. `HYPERDRIVE_REPLICA` → read replica, caching disabled. Used for reports, dashboards and exports.
  3. `HYPERDRIVE_REPLICA_CACHED` → read replica, caching on. Used only through a typed wrapper that requires `school_id` as a bind parameter and forbids RLS-dependent queries. Its main use is reference data and public pages.
- Tenant safety: an app-layer `school_id` filter **plus** Postgres RLS via `set_config('app.school_id', $1, true)` at the start of each transaction. Caching is disabled on RLS paths because the Hyperdrive cache key is the query text and cannot see session settings, so it would otherwise return school A's cached rows to school B.
- Time-series tables are declaratively partitioned (see PLAN §4). Old partitions are archived to R2.
- D1 holds only the platform registry (tenants, plans, flags, announcements): small, bounded and global. KV mirrors it for hot reads.

## Alternatives considered

1. **D1 as the primary, sharded per branch or academic year.** Rejected:
   - Attendance, audit and notifications alone exceed 10 GB within 1–2 years for a single school, so year-sharding would be needed from day one.
   - Cross-shard queries (student history across years, fee dues carried over, multi-branch reports) would have to be stitched in Workers, which hits subrequest and CPU limits.
   - A single writer per DB serializes the morning attendance burst and fee-day payments.
   - There is no RLS, no native partitioning and no read replicas under our control, and the ecosystem for financial-grade constraints is weaker.
   - Revisit only if a benchmark shows a per-tenant-per-year D1 layout meets the k6 targets with acceptable cross-year reporting.
2. **Durable Objects with SQLite as the primary (one DO per school).** Rejected: one object per tenant is a hot spot (about 1,000 req/s soft limit per object) and is capped at 10 GB. Analytics across tenants needs a separate pipeline.
3. **PlanetScale/MySQL via Hyperdrive.** Viable, but Postgres wins on RLS, partitioning, `pg_trgm`, and the Drizzle and Better Auth ecosystem.

## Consequences

- An extra external dependency (DB provider) with its own SLA, backups and PITR. This is documented in the runbook, with a quarterly restore drill.
- Each request transaction costs about 2 extra round trips (`BEGIN`/`set_config`, `COMMIT`). Mitigation: put Workers near the DB with Smart Placement, and batch statements.
- The app needs a migration discipline: Drizzle-generated SQL plus hand-written SQL for partitioning, RLS policies and functions.
