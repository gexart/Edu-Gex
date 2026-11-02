# ADR: ORM and migrations

- Status: Accepted
- Date: 2026-11-02

## Decision

**Drizzle ORM** with the `postgres` (postgres.js) driver over Hyperdrive. Migrations are generated with `drizzle-kit` and augmented by hand-written SQL files for partitioning, RLS policies, triggers and functions.

## Why

- Small, dependency-light, runs unmodified on Workers. There is no query engine binary and no WASM engine to load.
- Its SQL-shaped API makes keyset pagination, `unnest` bulk upserts, CTEs and `FOR UPDATE` row locks direct. These matter for attendance bulk writes and the number_series lock.
- The schema is TypeScript, so types flow into Zod (`drizzle-zod`) and Hono RPC.

## Guardrails

- All queries go through `packages/db/scoped.ts`, which injects `school_id` and wraps a transaction with `set_config`. A custom ESLint rule bans importing the raw client elsewhere.
- `OFFSET` is banned (lint), and list endpoints must use the keyset helper.
- Migrations run in CI against an ephemeral Postgres (Docker service) and against a Neon/Supabase branch per PR preview.
- Migrations are forward-only with an explicit "expand → migrate → contract" pattern for zero-downtime deploys.

## Alternatives

- Prisma with driver adapters: works on Workers now, but has a larger bundle and adds a generated client step. Rejected per the brief's default.
- Kysely: excellent, but has no schema-as-source-of-truth or migration generator. Drizzle covers both.
