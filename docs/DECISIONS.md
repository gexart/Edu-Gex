# Decisions & defaults

All Step 0 questions were answered on 2026-11-02 (the "FINAL prompt"). Anything later chosen by the build agent without asking is marked _(agent default)_.

## Locked decisions (from the owner)

| Area           | Decision                                                                                                                                                                                                                                               |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Domain         | `edugex.com`, DNS on Cloudflare. Hosts: `app.` (web), `api.`, `admin.` (Super Admin behind Access), `files.` (R2). Defined once in `packages/config/src/domain.ts` (`ROOT_DOMAIN`, overridable by env).                                                |
| School portals | The brief says `{school-slug}.edugex.in` while the root is `edugex.com`. Treated as a likely typo _(agent default)_: portals default to `{slug}.edugex.com`. Set `PORTAL_DOMAIN=edugex.in` on the Workers to use `.in` instead; no code change needed. |
| Framework      | Hono API + Vite/React SPA (ADR-framework)                                                                                                                                                                                                              |
| ORM            | Drizzle (ADR-orm)                                                                                                                                                                                                                                      |
| Auth           | Better Auth; OTP login for parents (ADR-auth)                                                                                                                                                                                                          |
| Database       | PostgreSQL on **Supabase, Mumbai (ap-south-1)** via Hyperdrive. Provider-neutral: only `DATABASE_URL` / Hyperdrive connection strings change to move to Neon or any Postgres 15+. Sizing and PITR: see "Database sizing" below.                        |
| Messaging      | MSG91 (SMS), Meta WhatsApp Cloud API (direct), Resend (email), web push. In-app + push are the defaults. SMS/WhatsApp are opt-in per school and per message category.                                                                                  |
| Boards         | CBSE and WBBSE templates first, ICSE after. Report cards are template-driven (JSON layout + grading config), so a new board is configuration, not code.                                                                                                |
| Attendance     | One row per student per day with per-period codes.                                                                                                                                                                                                     |

## Amendments applied

1. **RLS with pooled connections.** Tenant context is only ever set with `set_config('app.school_id', $1, true)` (transaction-local). The data-access layer (`withTenant`) is the only way to obtain a tenant query handle, and it always opens a transaction first. A test proves the context does not survive a transaction on a shared connection.
2. **Hyperdrive caching.** Off on `HYPERDRIVE` (tenant data). `HYPERDRIVE_CACHED` is only used through `cachedReference()`, whose call sites are listed in `docs/CACHED-QUERIES.md`.
3. **Receipt numbers.** Locked counter row per school + branch + series + financial year, inside the payment transaction. If contention appears, shard by cashier-counter prefix; never a DO counter.
4. **Messaging compliance.** A template registry stores the DLT template ID / WhatsApp template name. The sender refuses unapproved templates and enforces per-school monthly budgets (alert at 80%), dedupe and quiet hours. Onboarding steps are listed in BLOCKERS.md.
5. **Data residency.** See below.

## Data residency & DPDP position (checked 2026-11-02)

| Data                                                | Where it lives                                                    | India-only?                                                                                                                                                                                                                                                              |
| --------------------------------------------------- | ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Relational data (students, marks, fees, health)     | Supabase Postgres, AWS ap-south-1 (Mumbai)                        | **Yes**, for the primary and same-region replicas. Supabase PITR/backups are stored by the provider in the project's region; confirm in the Supabase dashboard for the chosen plan.                                                                                      |
| Files (documents, photos, PDFs) in R2               | R2 bucket created with location hint `apac`                       | **No guarantee.** R2 offers jurisdictions only for `eu`, `us` and `fedramp`. Location hints (including `apac`) are best-effort ([R2 data location](https://developers.cloudflare.com/r2/reference/data-location/)). India-only file storage is **not** guaranteed today. |
| KV (settings, permission sets, session cache)       | Cloudflare global network                                         | **No.** Replicated globally. Holds no student PII by design: IDs, permission strings and settings only.                                                                                                                                                                  |
| Durable Objects (chat, GPS live state, rate limits) | Placed near first user; can be pinned with jurisdiction `eu` only | **No guarantee.** Chat history is persisted to Postgres (India); DO storage holds transient state.                                                                                                                                                                       |
| Queues messages                                     | Cloudflare                                                        | **No guarantee.** Message payloads carry IDs only, never PII (enforced by message schemas).                                                                                                                                                                              |
| Logs (Workers Logs, Logpush)                        | Cloudflare / Logpush destination                                  | **No guarantee.** Structured logs exclude PII (redaction helper); Logpush can target an R2 bucket.                                                                                                                                                                       |
| D1 (platform registry: tenants, plans, flags)       | Cloudflare (location hint)                                        | No; holds no student PII.                                                                                                                                                                                                                                                |

**Position:** The DPDP Act 2023 does not currently require India-only storage for these data classes. It allows cross-border transfer except to countries the government restricts. So the design keeps student PII in the India-region Postgres and treats Cloudflare storage as processing/transient or PII-free, except R2 documents. We do **not** claim India-only storage for R2 files. If a school contractually needs India-only file storage, the option is an S3-compatible bucket in ap-south-1 behind the same storage adapter (`packages/adapters/src/storage.ts`).

## Database sizing (50k students)

- Hot data is about 15 GB and total about 40–60 GB/year (PLAN §8.2).
- Recommended Supabase compute: **Large (4 vCPU / 8 GB) to start, XL (4 vCPU / 16 GB) for production at 50k**, plus one read replica in the same region for reports. Use Supavisor/direct connection for Hyperdrive (Hyperdrive does its own pooling; use the direct connection string, port 5432).
- **PITR:** enable the PITR add-on (7-day minimum, 14 recommended) and keep the daily backups. A restore drill is in `docs/runbooks/restore.md`. Re-check plan names and prices on Supabase before purchase.

## Agent defaults

| Area            | Decision                                                                                                                         |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| Package manager | pnpm workspaces + Turborepo                                                                                                      |
| TypeScript      | 6.0.x (typescript-eslint 8 does not yet support TS 7); Vitest 4.1 (required by `@cloudflare/vitest-pool-workers`); ESLint 9      |
| DB tests        | PGlite (real Postgres compiled to WASM) in Vitest. No Docker is needed locally, and RLS is exercised under a non-superuser role. |
| IDs             | UUIDv7                                                                                                                           |
| Money           | integer paise (`bigint`), INR only                                                                                               |
| Time zone       | stored UTC, displayed and scheduled in `Asia/Kolkata` (per-school setting)                                                       |
| Academic year   | April–March default, configurable                                                                                                |
| PDF             | pdf-lib in queue consumers                                                                                                       |
| Router          | TanStack Router (code-based route tree)                                                                                          |
| Charts          | Recharts, lazy-loaded                                                                                                            |
| Error reporting | Sentry-compatible endpoint via `toucan-js`                                                                                       |
| i18n            | i18next; English complete, Bengali/Hindi scaffolded                                                                              |
| Accessibility   | WCAG 2.2 AA; axe in Playwright                                                                                                   |
| Local dev       | `wrangler dev` + a local Postgres (`DATABASE_URL`), or PGlite for tests                                                          |
| Environments    | `dev`, `staging`, `production`; preview versions per PR                                                                          |
