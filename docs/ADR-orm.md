# ADR: ORM and migrations

- Status: Accepted
- Date: 2026-11-02

## Decision

**Drizzle ORM** with the `postgres` (postgres.js) driver over Hyperdrive. **Migrations are hand-written SQL** (`packages/db/migrations`), because drizzle-kit cannot express partitioned tables, RLS policies, roles or triggers. The Drizzle TypeScript schema mirrors the SQL, and `schema-drift.test.ts` fails CI if any Drizzle column is missing or differs in nullability from the migrated database. _(Amended during Phase 1.)_

## Why

- Small, dependency-light, runs unmodified on Workers. There is no query engine binary and no WASM engine to load.
- Its SQL-shaped API makes keyset pagination, `unnest` bulk upserts, CTEs and `FOR UPDATE` row locks direct. These matter for attendance bulk writes and the number_series lock.
- The schema is TypeScript, so types flow into Zod (`drizzle-zod`) and Hono RPC.

## Guardrails

- All queries go through `packages/db/scoped.ts`, which injects `school_id` and wraps a transaction with `set_config`. A custom ESLint rule bans importing the raw client elsewhere.
- `OFFSET` is banned (lint), and list endpoints must use the keyset helper.
- Migrations run in CI against PGlite (real Postgres in WASM) in the unit tests, and against the staging Supabase database on deploy.
- Migrations are forward-only with an explicit "expand → migrate → contract" pattern for zero-downtime deploys.

## Alternatives

- Prisma with driver adapters: works on Workers now, but has a larger bundle and adds a generated client step. Rejected per the brief's default.
- Kysely: excellent, but has no schema-as-source-of-truth or migration generator. Drizzle covers both.
