# Progress checkpoints

Resume procedure: read `docs/PLAN.md`, `docs/TASKS.md`, `docs/DECISIONS.md` and this file, then continue from the first unchecked task in TASKS.md.

## Checkpoint 1: 2026-11-02 (Phase 1 foundation)

**Done** (see TASKS.md for notes): T1.1–T1.10 and T1.12 (T1.11 partial).

- `packages/db`: hand-written SQL migrations, Drizzle mirror + drift test. RLS on every tenant table. A `NOINHERIT` login role means queries outside `withTenant`/`withPlatform` fail in Postgres itself. There are pooled-connection leak tests, an append-only audit log, partition helpers, keyset paging, the job/chunk framework and the outbox.
- `apps/edge`: Hono Worker. Better Auth (password, Indian-mobile OTP, sessions, TOTP, Turnstile), tenant-from-host, permission cache in versioned KV, MFA enforcement, a generic `resource()` CRUD builder, and settings/RBAC/audit/jobs APIs.
- `apps/jobs`: queue consumer runtime (idempotent chunks, backoff, DLQ → partial), outbox relay cron and partition cron. Workflow classes exist but throw until their tasks land (T2.2, T2.3, T3.5, T3.6, T4.6, T7.1).
- `apps/web` + `packages/ui`: Gexart design system, split-screen login with Turnstile, role-aware shell with ⌘K, settings, role editor, audit viewer and job progress.

**Next:** T1.13 seed, T1.14 CI/CD, then Phase 2 people core (SIS + staff) before fanning out modules to subagents.

**Known issues**

- Web bundle is a single 314 KB-gzip chunk (budget 200 KB on parent routes). Fix with lazy module routes (tracked in T7.2).
- Workers deploys need the Cloudflare/Supabase accounts (BLOCKERS.md); config is validated only by `wrangler deploy --dry-run`.

**Run**

```bash
pnpm install
pnpm check          # typecheck + lint + tests + build
pnpm --filter @edugex/edge test
```

## Checkpoint 2: 2026-11-02 (people core + shared contracts; session paused at usage limit)

**Done since checkpoint 1:** T2.1, T2.4 and T2.5 APIs (tested); field encryption; gapless number series; shared `notification` + `external_charge` contracts (`queueNotification`, `postCharge`); migrations are now discovered from `packages/db/migrations` in filename order. 80 tests green.

**Next (resume here):**

1. Pre-scaffold per-module files (migration number ranges 0010–0099, schema/route/web/handler/pdf/seed placeholders) and write `docs/CONTRIBUTING-MODULES.md`, then fan out subagents in worktrees: attendance+timetable · academics content · exams/results · fees/payroll · admissions/front office/events · transport/hostel · library/inventory/health · communication · people UI + imports.
2. T1.13 seed, T1.14 CI/CD + rollback guide.
3. UIs for T2.1/T2.4/T2.5.
