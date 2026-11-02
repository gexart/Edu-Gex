# EduGex: Architecture & Delivery Plan

> EduGex, a multi-tenant School ERP by **Gexart**, Kolkata. Hosted entirely on Cloudflare. Sized for one school of up to 50,000 students (100k+ users, about 10k concurrent at peak).
>
> Status: **Step 0 (Plan)**. Date: 2026-11-02. Companion docs: [DECISIONS.md](DECISIONS.md), [ADR-framework](ADR-framework.md), [ADR-database](ADR-database.md), [ADR-orm](ADR-orm.md), [ADR-queues](ADR-queues.md), [ADR-auth](ADR-auth.md).

---

## 1. Architecture overview

### 1.1 Deployable units

| Unit           | Kind                                                   | Responsibilities                                                                                                                                      |
| -------------- | ------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `apps/web`     | Vite + React SPA (built into static assets)            | All role dashboards, PWA (offline attendance/timetable), public admission form                                                                        |
| `apps/edge`    | Worker (Hono) + static assets + Durable Object classes | `/api/*` (typed Hono RPC), auth, RBAC, tenant resolution, webhook ingress, serves SPA with SPA fallback, DO classes (realtime, counters, rate limits) |
| `apps/jobs`    | Worker (no public routes)                              | Queue consumers, Cron Triggers, Workflow classes, PDF rendering, read-model projections, archival                                                     |
| `apps/console` | Same SPA bundle, `/console` routes, separate hostname  | Super Admin console behind **Cloudflare Access** (`console.edugex.<domain>`)                                                                          |

The request path (`edge`) and the background path (`jobs`) are separate Workers. Heavy jobs therefore never compete with interactive requests for CPU or deploy cadence, and each can have its own `limits.cpu_ms`.

### 1.2 Architecture diagram

```mermaid
flowchart LR
  subgraph Clients
    P[Parents / Students<br/>mobile PWA]
    S[Staff / Admin<br/>desktop SPA]
    SA[Super Admin]
    RZ[Razorpay webhooks]
    BUS[Bus GPS devices / driver app]
  end

  subgraph CF[Cloudflare edge]
    WAF[WAF + Rate Limiting rules<br/>+ Turnstile]
    ACC[Cloudflare Access]
    subgraph EDGE[Worker: edge]
      ASSETS[Static assets<br/>SPA + PWA]
      API[Hono API<br/>auth, RBAC, tenant ctx]
      DOrt[DO: ClassRoom / ChatRoom / BusRoute<br/>WebSocket hibernation]
      DOrl[DO: RateLimiter, TenantBudget,<br/>JobProgress]
    end
    subgraph JOBS[Worker: jobs]
      QC[Queue consumers]
      CRON[Cron Triggers]
      WF[Workflows:<br/>Promotion, ReportCards,<br/>Payroll, Import, ResultPublish]
      PDF[pdf-lib renderer]
    end
    KV[(KV: settings,<br/>permission sets, flags)]
    CACHE[(Cache API)]
    D1[(D1: platform config,<br/>tenant registry)]
    R2[(R2: documents, photos,<br/>PDFs, result JSON, archives)]
    IMG[Images: resize]
    Q[[Queues + DLQs]]
    HD[Hyperdrive<br/>primary - no cache<br/>replica - cached]
    AE[(Analytics Engine)]
    LOGS[Workers Logs / Logpush]
  end

  subgraph DB[Managed PostgreSQL]
    PG[(Primary<br/>partitioned tables + RLS)]
    RR[(Read replica)]
  end

  EXT[SMS / WhatsApp / Email / Web Push<br/>provider APIs]

  P & S --> WAF --> EDGE
  SA --> ACC --> EDGE
  RZ --> WAF
  BUS --> WAF
  API --> KV & CACHE & D1 & R2 & Q
  API --> HD
  API <--> DOrt & DOrl
  HD --> PG
  HD --> RR
  Q --> QC
  CRON --> Q
  QC --> WF
  QC & WF --> HD
  QC & WF --> R2
  QC --> EXT
  QC --> DOrt
  R2 --> IMG
  EDGE & JOBS --> AE & LOGS
```

### 1.3 Feature → Cloudflare service map

| Feature                                                                                | Services                                                                                                                      |
| -------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| UI hosting, PWA                                                                        | Workers static assets (`not_found_handling: single-page-application`)                                                         |
| CRUD API (all modules)                                                                 | Worker `edge` → Hyperdrive (caching **disabled**) → Postgres primary                                                          |
| Dashboards, reports, analytics                                                         | Read models in Postgres served through Hyperdrive replica config (cached), plus KV for counters                               |
| Tenant registry, plans, feature flags                                                  | D1 (`platform` DB, bounded size) mirrored to KV for hot reads                                                                 |
| Settings, permission sets, timetable, class lists                                      | KV + Cache API with versioned keys (`v{n}`) and explicit invalidation                                                         |
| Documents, photos, study material, generated PDFs                                      | R2 (presigned PUT/GET, 5–15 min TTL), Images for thumbnails                                                                   |
| Bulk imports, report cards, fan-out, reminders                                         | Queues (chunked 200–500 records per message) with DLQs                                                                        |
| Scheduled jobs (absence alerts, fee reminders, daily summaries, partition maintenance) | Cron Triggers on `jobs` → enqueue                                                                                             |
| Year-end promotion, bulk report cards, payroll, result publish, tenant onboarding      | Workflows (durable, resumable steps)                                                                                          |
| Chat, live attendance counts, live bus GPS, job progress                               | Durable Objects sharded per room / section / route / job, with WebSocket hibernation                                          |
| Rate limits, per-tenant fairness                                                       | Cloudflare Rate Limiting rules (IP), plus DO counters (user / tenant)                                                         |
| Receipt / admission / TC number series                                                 | Postgres `number_series` row lock inside the money transaction (gapless; see ADR-queues §5)                                   |
| Payments                                                                               | Razorpay REST via `fetch`, webhook ingress → idempotency table → ledger transaction                                           |
| Email                                                                                  | Provider API via `fetch` (Resend default), Cloudflare Email Routing for inbound support                                       |
| Security                                                                               | WAF managed rules, Turnstile (login, OTP, public forms), Access (console), secure headers                                     |
| Observability                                                                          | Workers Logs (structured JSON), Logpush → R2, Analytics Engine (latency, queue lag, per-tenant usage), Sentry via `toucan-js` |

### 1.4 Platform limits we rely on (verified 2026-11-02)

| Limit (Workers Paid)                         | Value                                                                                           | Source                                                                                |
| -------------------------------------------- | ----------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Worker CPU per request                       | 30 s default, up to 5 min (`limits.cpu_ms`)                                                     | [Workers limits](https://developers.cloudflare.com/workers/platform/limits/)          |
| Isolate memory                               | 128 MB                                                                                          | same                                                                                  |
| Subrequests per request                      | 10,000                                                                                          | same                                                                                  |
| Simultaneous open connections per invocation | 6                                                                                               | same                                                                                  |
| Bundle size                                  | 64 MiB uncompressed; 1 s startup                                                                | same                                                                                  |
| Queue message size / batch                   | 128 KB; max batch 100; `sendBatch` 100 msgs or 256 KB                                           | [Queues limits](https://developers.cloudflare.com/queues/platform/limits/)            |
| Queue throughput                             | 5,000 msg/s per queue                                                                           | same                                                                                  |
| Consumer concurrency / wall time             | 250 / 15 min, CPU up to 5 min                                                                   | same                                                                                  |
| Queue retention / max delay                  | 14 days / 24 h                                                                                  | same                                                                                  |
| DO storage                                   | 10 GB per object (SQLite); about 1,000 req/s soft per object                                    | [DO limits](https://developers.cloudflare.com/durable-objects/platform/limits/)       |
| Hyperdrive                                   | 25 configs; about 100 origin connections per config; 60 s max query; 50 MB cached response      | [Hyperdrive limits](https://developers.cloudflare.com/hyperdrive/platform/limits/)    |
| Hyperdrive cache                             | read-only queries only, not those using `NOW()`/STABLE/VOLATILE functions; default max_age 60 s | [Query caching](https://developers.cloudflare.com/hyperdrive/concepts/query-caching/) |
| D1                                           | 10 GB per database, 30 s per query                                                              | [D1 limits](https://developers.cloudflare.com/d1/platform/limits/)                    |
| KV                                           | 1 write/s per key; 25 MiB value; min `cacheTtl` 30 s                                            | [KV limits](https://developers.cloudflare.com/kv/platform/limits/)                    |
| Workflows                                    | 10k steps (up to 25k); 1 MiB step result; 100 instance creations/s per workflow                 | [Workflows limits](https://developers.cloudflare.com/workflows/reference/limits/)     |

Two design consequences:

1. **KV's 1 write/s per key** means KV must never hold counters. Live counters live in DOs, and KV holds only slowly changing, versioned snapshots.
2. **Only 6 open connections per invocation.** The API fans out at most 3–4 parallel subrequests per route, and bulk work belongs in consumers.

---

## 2. Monorepo layout

```
edugex/
  apps/
    web/            Vite + React + Tailwind + shadcn/ui SPA (PWA)
    edge/           Hono Worker: API, auth, assets, Durable Objects
    jobs/           Queue consumers, crons, Workflows, PDF rendering
  packages/
    db/             Drizzle schema, SQL migrations (partitioning, RLS), query helpers
    core/           Zod schemas, permission catalogue, domain logic (pure TS, unit-tested)
    ui/             Design system (tokens, components, data table, command palette)
    pdf/            pdf-lib templates (report card, receipt, ID card, payslip, TC)
    adapters/       SMS / WhatsApp / email / push / payment provider adapters
    config/         eslint, tsconfig, tailwind preset
  tools/seed/       Scalable demo seeder (N students, all 20 roles)
  load/k6/          Load-test scenarios + results
  docs/             Plan, ADRs, runbooks, role guides
  brand/            Gexart logo and brand assets
```

Tooling: pnpm workspaces + Turborepo, TypeScript strict, ESLint (flat config) + Prettier, Husky + commitlint (conventional commits), Vitest with `@cloudflare/vitest-pool-workers`, Playwright, k6.

---

## 3. Data model (ERD)

### 3.1 Conventions

- Every tenant table has `school_id uuid NOT NULL`. Branch-scoped tables also have `branch_id`. Year-scoped tables also have `academic_year_id`.
- Primary keys are UUIDv7 (time-ordered, so B-tree inserts stay cheap and IDs are usable as keyset cursors).
- Every table has `created_at`, `updated_at` and `created_by`. Soft-deletable tables have `deleted_at` and partial indexes `WHERE deleted_at IS NULL`.
- Money is `bigint` paise. It is never float or `numeric` in app code.
- Marks are `numeric(6,2)`, held in a `Decimal` wrapper in TS.
- Sensitive PII (Aadhaar, medical notes, bank account numbers) uses envelope encryption (AES-GCM, WebCrypto) with per-tenant data keys, plus a blind index for exact-match search.

### 3.2 Core ERD (Phase 1–3)

```mermaid
erDiagram
  SCHOOL ||--o{ BRANCH : has
  SCHOOL ||--o{ ACADEMIC_YEAR : defines
  ACADEMIC_YEAR ||--o{ TERM : splits
  BRANCH ||--o{ CLASS : offers
  CLASS ||--o{ SECTION : has
  SCHOOL ||--o{ SUBJECT : catalogues
  SECTION ||--o{ SECTION_SUBJECT : teaches
  SUBJECT ||--o{ SECTION_SUBJECT : in
  STAFF ||--o{ SECTION_SUBJECT : assigned

  SCHOOL ||--o{ APP_USER : has
  APP_USER ||--o{ USER_ROLE : granted
  ROLE ||--o{ USER_ROLE : in
  ROLE ||--o{ ROLE_PERMISSION : bundles
  APP_USER ||--o{ PERMISSION_OVERRIDE : has
  APP_USER |o--o| STAFF : "is"
  APP_USER |o--o| STUDENT : "is"
  APP_USER |o--o{ GUARDIAN : "is"

  STUDENT ||--o{ ENROLMENT : "per year"
  ENROLMENT }o--|| SECTION : in
  STUDENT ||--o{ STUDENT_GUARDIAN : linked
  GUARDIAN ||--o{ STUDENT_GUARDIAN : linked
  STUDENT ||--o{ DOCUMENT : owns

  SECTION ||--o{ TIMETABLE_SLOT : schedules
  ENROLMENT ||--o{ ATTENDANCE_DAY : "partitioned by month"

  EXAM ||--o{ EXAM_PAPER : has
  EXAM_PAPER ||--o{ MARK : records
  ENROLMENT ||--o{ MARK : earns
  ENROLMENT ||--o{ RESULT_SUMMARY : "read model"

  FEE_STRUCTURE ||--o{ FEE_INSTALLMENT : splits
  ENROLMENT ||--o{ FEE_DEMAND : owes
  FEE_DEMAND ||--o{ FEE_ALLOCATION : settled_by
  PAYMENT ||--o{ FEE_ALLOCATION : allocates
  PAYMENT ||--o{ LEDGER_ENTRY : posts

  SCHOOL ||--o{ AUDIT_LOG : "partitioned by month"
  SCHOOL ||--o{ JOB : runs
  JOB ||--o{ JOB_CHUNK : splits
```

### 3.3 Table inventory by module

| Module                  | Tables (★ = partitioned, ◆ = read model)                                                                                                                                                                                                                        |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tenant & settings       | `school`, `branch`, `academic_year`, `term`, `class`, `section`, `subject`, `house`, `grading_scheme`, `grade_band`, `holiday`, `number_series`, `school_setting`, `module_toggle`                                                                              |
| Identity & RBAC         | `app_user`, `credential`, `session`, `otp_challenge`, `role`, `permission`, `role_permission`, `user_role` (scoped: school/branch/section), `permission_override`, `device`, `audit_log`★                                                                       |
| SIS                     | `student`, `guardian`, `student_guardian`, `enrolment`, `student_document`, `medical_profile` (encrypted), `transfer_certificate`, `promotion_batch`, `student_timeline`★                                                                                       |
| Staff / HR              | `staff`, `staff_contract`, `staff_document`, `staff_attendance`★, `leave_type`, `leave_balance`, `leave_request`, `salary_structure`, `payroll_run`, `payslip`, `appraisal`                                                                                     |
| Academics               | `section_subject`, `timetable_version`, `timetable_slot`, `substitution`, `syllabus_unit`, `lesson_plan`, `homework`, `homework_submission`, `study_material`, `online_test`, `test_question`, `test_attempt`                                                   |
| Attendance              | `attendance_day`★, `attendance_period_log`★ (only when period-wise is enabled), `attendance_daily_summary`◆, `attendance_monthly_summary`◆                                                                                                                      |
| Exams                   | `exam_scheme`, `exam`, `exam_paper`, `datesheet`, `seating_plan`, `admit_card`, `mark`, `mark_lock`, `moderation`, `grace_rule`, `re_evaluation`, `co_scholastic_grade`, `report_card_template`, `result_summary`◆, `class_result_stats`◆, `result_publication` |
| Fees & finance          | `fee_head`, `fee_structure`, `fee_installment`, `concession`, `fee_demand`, `payment`★, `fee_allocation`, `refund`, `ledger_account`, `ledger_entry`★, `expense`, `payment_webhook_event`★, `reconciliation_run`, `fee_dues`◆                                   |
| Communication           | `notice`, `notice_audience`, `notification`★, `notification_delivery`★, `chat_thread`, `chat_message`★, `ptm_slot`, `ptm_booking`, `event`, `gallery_album`, `push_subscription`                                                                                |
| Admissions CRM          | `enquiry`, `application`, `application_stage_event`, `entrance_test`, `interview`, `offer`, `admission_document`                                                                                                                                                |
| Front office & security | `visitor`, `gate_pass`, `gate_log`★, `complaint`                                                                                                                                                                                                                |
| Transport               | `vehicle`, `route`, `stop`, `route_stop`, `driver`, `transport_allocation`, `gps_ping`★, `maintenance_log`, `fuel_log`                                                                                                                                          |
| Hostel                  | `hostel`, `room`, `bed`, `hostel_allocation`, `mess_menu`, `outpass`, `hostel_attendance`★, `hostel_incident`                                                                                                                                                   |
| Library                 | `book`, `book_copy`, `circulation`, `reservation`, `library_fine`                                                                                                                                                                                               |
| Inventory               | `item`, `stock_location`, `stock_movement`★, `vendor`, `purchase_order`, `po_line`, `sale`                                                                                                                                                                      |
| Health                  | `infirmary_visit` (encrypted), `health_incident`, `counseling_note` (encrypted, restricted)                                                                                                                                                                     |
| Platform                | (D1) `tenant`, `plan`, `subscription`, `feature_flag`, `announcement`, `support_ticket`; (Postgres) `job`, `job_chunk`, `idempotency_key`, `outbox`                                                                                                             |

The full column-level ERD for each module is written in the phase that builds it (rule: "Update ERD each phase") and kept in `docs/erd/<module>.md`.

### 3.4 Attendance storage design (the largest table)

Naive period-wise storage needs 50,000 students × 8 periods × 220 days = **88M rows/year**. Instead:

- **`attendance_day`**: one row per enrolment per school day: `status` (P/A/L/H/E), `period_codes char(12)` (one char per period, `-` = not marked), `late_minutes`, `source`, `marked_by`, `marked_at`. Volume: **about 11M rows/year**, partitioned monthly (about 1M rows per partition).
- Period-wise marking updates the row in place using `overlay(period_codes placing $code from $period for 1)`. One section's period is a single `UPDATE ... FROM unnest($ids, $codes)` statement.
- **`attendance_period_log`** (also monthly partitions) keeps per-period authorship only when the school enables period-wise mode, for accountability. Rows are appended asynchronously through the `readmodel` queue, never on the hot path.
- `day_status` is derived from period codes using a configurable rule (for example, absent for 50% or more of periods means half-day).

---

## 4. Partitioning, indexing, pagination

### 4.1 Partitioned tables

| Table                                                                         | Partition key | Granularity | Est. rows/yr (50k)     | Retention online → archive            |
| ----------------------------------------------------------------------------- | ------------- | ----------- | ---------------------- | ------------------------------------- |
| `attendance_day`                                                              | `date`        | month       | 11M                    | 3 years → R2 Parquet                  |
| `attendance_period_log`                                                       | `date`        | month       | 88M (opt-in)           | 1 year → R2                           |
| `audit_log`                                                                   | `created_at`  | month       | 15–25M                 | 2 years → R2 (immutable, Object Lock) |
| `notification_delivery`                                                       | `created_at`  | month       | 30–40M                 | 6 months → R2                         |
| `notification` (in-app inbox)                                                 | `created_at`  | month       | 5M                     | 1 year                                |
| `payment`, `ledger_entry`                                                     | `created_at`  | year        | 0.3M / 1M              | permanent (8 years for compliance)    |
| `payment_webhook_event`                                                       | `received_at` | month       | 0.5M                   | 1 year                                |
| `chat_message`                                                                | `created_at`  | month       | 3–6M                   | 2 years                               |
| `gate_log`                                                                    | `at`          | month       | 6–12M                  | 1 year                                |
| `gps_ping`                                                                    | `at`          | month       | 16M (1 sample/min/bus) | 3 months → R2                         |
| `staff_attendance`, `hostel_attendance`, `stock_movement`, `student_timeline` | date          | year        | < 2M each              | 5 years                               |

- Native Postgres declarative range partitioning, using `pg_partman` where the provider supports it. Otherwise a `jobs` cron runs `ensure_partitions(n_ahead => 3)` daily.
- The archive Workflow does: detach partition → `COPY` to CSV/Parquet in R2 (streamed via a consumer) → verify row count and checksum → drop. Archived data stays queryable for compliance via an "archive export" request.

### 4.2 Indexing rules

- Composite indexes lead with `school_id` (then `branch_id`/`academic_year_id` if scoped), then the filter column, then the sort key. Example: `attendance_day (school_id, section_id, date)` and `(school_id, enrolment_id, date)`.
- Every foreign key is indexed. Partial indexes cover `deleted_at IS NULL` and common status filters (`fee_demand WHERE balance > 0`).
- Search uses `pg_trgm` GIN on `student(name_search)`, `guardian(phone)`, and blind-index columns.
- CI runs `EXPLAIN (ANALYZE, BUFFERS)` against the seeded 50k DB for every list endpoint (a "query-plan snapshot" test). It fails on a Seq Scan over more than 10k rows.

### 4.3 Pagination

- Keyset pagination only, on `(sort_key, id)` with an opaque base64 cursor. `OFFSET` is banned by a lint rule in `packages/db`.
- Total counts come from read-model counters or `estimate` (pg_class stats). Exact `COUNT(*)` only on filtered sets under 10k.
- The frontend uses virtualized TanStack Table with infinite query.

---

## 5. Multi-tenancy & security model

1. **Tenant resolution**: hostname (`<school>.edugex.in` or a custom domain) maps to `tenant` in KV (sourced from D1). The session cookie carries `school_id`, and it must match the host.
2. **Data-access layer**: every repository function takes a `TenantCtx { schoolId, branchIds, userId, perms }`. The Drizzle helper `scoped(table)` injects `school_id = $1` into every query. A lint rule bans raw `db.select()` outside `packages/db/scoped`.
3. **Postgres RLS (defense in depth)**: every tenant table has `USING (school_id = current_setting('app.school_id')::uuid)`. Each request transaction begins with `SELECT set_config('app.school_id', $1, true)`. The app connects as `edugex_app` (no `BYPASSRLS`). Migrations run as the owner, and the platform console uses a separate `edugex_platform` role.
4. **Hyperdrive caching vs RLS**: Hyperdrive caches by query text only. It cannot see `app.school_id`. Therefore the tenant-facing Hyperdrive config is **`--caching-disabled`**. Cached reads go only through a second config (`HYPERDRIVE_REPLICA_CACHED`) whose queries must carry `school_id` as an explicit bind parameter, which a typed wrapper enforces. Application-level caching uses KV/Cache API with tenant-prefixed keys.
5. **Tenant-isolation tests**: a dedicated suite seeds schools A and B and calls every API route as A with B's IDs. It asserts 404 and that no rows from B come back. The same tests run with the app-layer filter disabled, to prove RLS alone holds.
6. **Noisy tenant protection**: `TenantBudget` DO token buckets (requests/s and bulk job slots per tenant); queue messages carry `schoolId`, and consumers re-enqueue with delay when a tenant exceeds its fair share; plan-based limits are stored in D1.

---

## 6. Permission matrix

Permissions are `module.action` (`view`, `create`, `update`, `delete`, `approve`, `export`, plus module-specific ones such as `fees.collect`, `fees.refund`, `exam.publish`, `marks.unlock`, `attendance.mark`). Grants can be scoped to **school / branch / section / self / own-children**. The full catalogue lives in `packages/core/permissions.ts` and is the single source for API guards, UI guards and the role editor.

Legend: **M** manage (full CRUD + approve), **W** write (create/update), **R** read, **S** self/own scope only, **C** own classes/sections only, **–** none.

| Role ↓ / Module →            | Settings | Users/RBAC | Admissions | SIS | Staff/HR | Payroll | Academics | Attendance | Exams/Marks | Results publish | Fees | Finance/Ledger | Comms | Transport | Hostel | Library | Inventory | Health | Front office | Reports | Audit |
| ---------------------------- | -------- | ---------- | ---------- | --- | -------- | ------- | --------- | ---------- | ----------- | --------------- | ---- | -------------- | ----- | --------- | ------ | ------- | --------- | ------ | ------------ | ------- | ----- |
| 1 Super Admin                | M*       | M*         | R*         | R*  | R*       | –       | R*        | R*         | R*          | –               | R*   | –              | M*    | R*        | R*     | R*      | R*        | –      | R*           | M*      | M*    |
| 2 School Admin               | M        | M          | M          | M   | M        | M       | M         | M          | M           | M               | M    | M              | M     | M         | M      | M       | M         | R      | M            | M       | R     |
| 3 Principal / VP             | R        | R          | M          | M   | M        | R       | M         | M          | M           | M               | R    | R              | M     | R         | R      | R       | R         | R      | R            | M       | R     |
| 4 Coordinator / HOD          | –        | –          | R          | R   | R        | –       | M         | R          | M           | –               | –    | –              | W     | –         | –      | –       | –         | –      | –            | R       | –     |
| 5 Teacher                    | –        | –          | –          | C   | S        | S       | C         | C          | C           | –               | –    | –              | C     | –         | –      | R       | –         | –      | –            | C       | –     |
| 6 Class Teacher              | –        | –          | –          | C+  | S        | S       | C         | C+         | C           | –               | R(C) | –              | C     | R(C)      | –      | R       | –         | R(C)   | –            | C       | –     |
| 7 Student                    | –        | S          | –          | S   | –        | –       | S         | S          | S           | –               | S    | –              | S     | S         | S      | S       | –         | –      | –            | –       | –     |
| 8 Parent                     | –        | S          | S          | S   | –        | –       | S         | S          | S           | –               | S    | –              | S     | S         | S      | S       | –         | S      | –            | –       | –     |
| 9 Accountant                 | R        | –          | R          | R   | –        | R       | –         | –          | –           | –               | M    | M              | W     | R         | R      | –       | R         | –      | –            | R       | –     |
| 10 Admissions / Front office | –        | –          | M          | W   | –        | –       | –         | –          | –           | –               | R    | –              | W     | –         | –      | –       | –         | –      | M            | R       | –     |
| 11 Exam Controller           | –        | –          | –          | R   | –        | –       | R         | R          | M           | M               | –    | –              | W     | –         | –      | –       | –         | –      | –            | R       | –     |
| 12 HR / Payroll              | –        | R          | –          | –   | M        | M       | –         | –          | –           | –               | –    | R              | W     | –         | –      | –       | –         | –      | –            | R       | –     |
| 13 Transport Admin           | –        | –          | –          | R   | R        | –       | –         | –          | –           | –               | R    | –              | W     | M         | –      | –       | –         | –      | –            | R       | –     |
| 14 Hostel Warden             | –        | –          | –          | R   | –        | –       | –         | R          | –           | –               | R    | –              | W     | –         | M      | –       | –         | R      | –            | R       | –     |
| 15 Librarian                 | –        | –          | –          | R   | R        | –       | –         | –          | –           | –               | –    | –              | –     | –         | –      | M       | –         | –      | –            | R       | –     |
| 16 Inventory / Store         | –        | –          | –          | R   | –        | –       | –         | –          | –           | –               | R    | R              | –     | –         | –      | –       | M         | –      | –            | R       | –     |
| 17 IT / System Admin         | R        | M          | –          | R   | R        | –       | –         | –          | –           | –               | –    | –              | –     | –         | –      | –       | –         | –      | –            | R       | R     |
| 18 Counselor / Medical       | –        | –          | –          | R   | –        | –       | –         | R          | –           | –               | –    | –              | –     | –         | R      | –       | –         | M      | –            | –       | –     |
| 19 Alumni / Placement        | –        | –          | –          | R†  | –        | –       | –         | –          | –           | –               | –    | –              | W     | –         | –      | –       | –         | –      | –            | –       | –     |
| 20 Security / Gate           | –        | –          | –          | R‡  | –        | –       | –         | –          | –           | –               | –    | –              | –     | –         | –      | –       | –         | –      | M§           | –       | –     |

\* Platform scope, cross-tenant, through the console only. Impersonation is logged and time-boxed (30 min) and shows a banner to the impersonated session.
C+ = class-teacher extras: report-card remarks, behaviour notes, PTM scheduling, approving leave for their own section.
† Alumni records only. ‡ Name/photo/guardian-pickup list only. § Visitor, gate pass and gate log only.
**Health** data (medical, counseling) is never readable by Super Admin or School Admin by default (DPDP purpose limitation). School Admin can grant break-glass access, which is audit-logged and notifies the counselor.

---

## 7. Queue & Workflow catalogue

Message envelope (Zod, versioned):

```ts
{ v: 1, type: string, jobId?: string, chunk?: { index: number, total: number },
  schoolId: string, idempotencyKey: string, requestedBy: string, traceId: string,
  payload: T }   // payload carries IDs only, never PII blobs; ≤ 64 KB target
```

Consumer contract: validate → check `job_chunk`/`idempotency_key` (skip if done) → do work in one DB transaction → mark done → `msg.ack()`. Transient errors call `msg.retry({ delaySeconds: backoff(attempts) })`. Permanent errors go to DLQ after `max_retries`. Progress increments go to the `JobProgress` DO, which pushes to UI via WebSocket and flushes to `job` every 2 s.

| Queue             | Producer                                         | Chunk / batch                                  | Retries → DLQ        | Consumer concurrency | Notes                                                                                                       |
| ----------------- | ------------------------------------------------ | ---------------------------------------------- | -------------------- | -------------------- | ----------------------------------------------------------------------------------------------------------- |
| `q-import`        | Import Workflow                                  | 250 rows per msg (staged CSV rows in R2 → IDs) | 5 → `dlq-import`     | 20                   | Students, staff, marks, fee opening balances; 50k students = 200 msgs                                       |
| `q-pdf`           | Workflows (ReportCards, IDCards, Receipts batch) | 25 PDFs per msg, consumer batch 4              | 5 → `dlq-pdf`        | 100                  | pdf-lib, about 50–150 ms CPU per PDF; output to R2 `pdf/{school}/{kind}/{year}/{id}.pdf`                    |
| `q-notify-fanout` | API (notice publish), crons                      | 1 msg per audience segment                     | 3 → `dlq-notify`     | 20                   | Resolves audience → recipient IDs → emits per-channel chunks                                                |
| `q-send-urgent`   | fanout                                           | 100 recipients per msg                         | 8 → `dlq-send`       | 100                  | Emergency broadcast, OTP, absence alerts. Separate queue so bulk never starves urgent                       |
| `q-send-bulk`     | fanout                                           | 100 recipients per msg                         | 8 → `dlq-send`       | 50                   | Circulars, fee reminders; per-provider rate shaping via DO token bucket                                     |
| `q-readmodel`     | API after commit (outbox relay)                  | consumer batch 100                             | 10 → `dlq-readmodel` | 20                   | Upserts attendance summaries, fee dues, result stats, dashboard counters; idempotent by `(entity, version)` |
| `q-payments`      | Razorpay webhook ingress                         | 1 event per msg                                | 10 → `dlq-payments`  | 10                   | Webhook handler only verifies signature, stores raw event, enqueues, returns 200                            |
| `q-archive`       | Archive Workflow                                 | 1 partition-slice per msg (100k rows)          | 5 → `dlq-archive`    | 2                    | Streams to R2 Parquet/CSV                                                                                   |

**Outbox pattern**: domain writes insert into `outbox` in the same transaction. A relay drains the outbox (run on `ctx.waitUntil` after commit, with a 1-minute cron sweeper as a safety net) to Queues. This gives at-least-once delivery with no lost events if the Worker dies between commit and `send`.

| Workflow                   | Steps (each idempotent, ≤ 1 MiB result)                                                                                                      | Scale                           |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------- |
| `StudentImportWorkflow`    | validate CSV (streamed from R2) → stage → dedupe → enqueue chunks → await completion (poll `job`) → report                                   | 50k rows in < 10 min target     |
| `ReportCardWorkflow`       | lock marks → compute results (SQL set-based per section) → write `result_summary` → enqueue PDF chunks → await → build ZIP index per section | 50k PDFs in < 30 min target     |
| `ResultPublishWorkflow`    | snapshot results → render per-student JSON to R2 → warm Cache API → flip `result_publication.published_at` → fan-out notifications           | result day served from R2/cache |
| `YearEndPromotionWorkflow` | preview → approval wait (`step.waitForEvent`) → per-section promote (new `enrolment`) → carry fee balances → close year                      | reversible until final step     |
| `PayrollRunWorkflow`       | snapshot attendance/leave → compute → approval wait → post ledger → enqueue payslip PDFs → notify                                            | 4k staff                        |
| `TenantOnboardingWorkflow` | create tenant (D1) → DB seed defaults → roles → admin invite → DNS/custom hostname                                                           |                                 |
| `PartitionArchiveWorkflow` | detach → export chunks → verify checksums → drop → record                                                                                    | monthly                         |

**Crons** (`jobs` Worker; all enqueue only, never do bulk work inline):

- every minute: outbox sweeper, DLQ depth check → alert
- 10:30 IST weekdays: absence alerts (sections marked by then)
- 07:00 IST daily: fee reminders (due in 3 days / overdue), birthday wishes
- 23:30 IST: daily summaries and dashboard snapshot; payment reconciliation vs Razorpay settlements
- 02:00 IST Sunday: `ensure_partitions`, archive eligible partitions, R2 lifecycle audit

---

## 8. Capacity model (single 50k-student school)

### 8.1 Population

| Entity               | Count                                               |
| -------------------- | --------------------------------------------------- |
| Students             | 50,000                                              |
| Guardians (accounts) | ~60,000 (about 1.2 per student after sibling dedup) |
| Staff                | 4,000 (about 2,500 teaching)                        |
| Sections             | ~1,250 (40 per section)                             |
| Users total          | ~114,000                                            |
| School days/year     | 220                                                 |

### 8.2 Rows per year (largest tables)

| Table                            | Formula                             | Rows/yr                                                              |
| -------------------------------- | ----------------------------------- | -------------------------------------------------------------------- |
| `attendance_day`                 | 50k × 220                           | 11.0M                                                                |
| `attendance_period_log` (opt-in) | 50k × 8 × 220                       | 88M                                                                  |
| `mark`                           | 50k × 8 subjects × 6 assessments    | 2.4M                                                                 |
| `fee_demand`                     | 50k × 12 installments × ~1.5 heads  | 0.9M                                                                 |
| `payment` / `ledger_entry`       | ~250k / ~1M                         | 1.25M                                                                |
| `notification_delivery`          | 60k guardians × ~50 msgs/month × 10 | ~30M                                                                 |
| `audit_log`                      | ~70k writes/day × 220 + logins      | ~20M                                                                 |
| `gate_log`                       | 50k × 2 × 220                       | 22M (if gate scanning enabled; otherwise ~2M visitor/exception logs) |
| `gps_ping`                       | 200 buses × 360 samples × 220       | 16M                                                                  |
| `homework_submission`            | 50k × 3/week × 40                   | 6M                                                                   |

Estimated Postgres size: **about 40–60 GB/year including indexes**, with about 15 GB hot. This is comfortable for a single primary with 4–8 vCPU / 16–32 GB RAM.

### 8.3 Peak scenarios & RPS

| Scenario                         | Assumption                                                 | Peak API RPS | DB QPS        | Mitigation                                                                                                                               |
| -------------------------------- | ---------------------------------------------------------- | ------------ | ------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Normal school hours              | 10k concurrent, 1 req/10 s                                 | ~1,000       | ~400          | KV-cached settings/permissions, read models                                                                                              |
| Morning attendance (08:00–08:30) | 1,250 section submits + 2,500 teachers loading class lists | ~150         | ~300          | Class list cached in KV per section-version; 1 bulk `UPDATE ... unnest` per submit; PWA offline queue smooths spikes                     |
| Result day                       | 110k users, 40% in the first 10 min, about 5 req each      | ~1,500 burst | < 50          | Per-student result JSON/PDF pre-rendered in R2 behind Cache API; the DB is **not** touched for result views; waiting-room page if needed |
| Fee due date                     | ~20k payments over 2 days; peak ~10 payments/s             | ~300         | ~200 writes/s | Single-transaction ledger write, number_series row lock (~1 ms hold); webhooks queued                                                    |
| Admission season                 | public form, 5k applications/day                           | ~50          | low           | Turnstile, R2 direct upload for docs                                                                                                     |
| Notice to all parents            | 60k recipients × 3 channels                                | n/a (async)  | —             | Fan-out: 600 chunks × 100; providers rate-shaped to their TPS                                                                            |

### 8.4 Per-route budget (enforced by tests + Analytics Engine alarms)

| Route class                                | CPU p99 | Subrequests    | DB round trips           | p95 latency target |
| ------------------------------------------ | ------- | -------------- | ------------------------ | ------------------ |
| Cached read (settings, timetable, results) | < 5 ms  | ≤ 2 (KV/Cache) | 0                        | < 100 ms           |
| List / detail read                         | < 15 ms | ≤ 4            | ≤ 3 (incl. `set_config`) | < 400 ms           |
| Write (attendance bulk, marks, payment)    | < 40 ms | ≤ 6            | ≤ 5 in one txn           | < 800 ms           |
| Webhook ingress                            | < 10 ms | ≤ 3            | 1                        | < 300 ms           |
| Queue consumer batch                       | < 30 s  | ≤ 1,000        | chunked                  | n/a                |

Hyperdrive connection budget: about 100 origin connections per config at about 5 ms average hold gives roughly 20k queries/s theoretical capacity, well above the 400–1,000 QPS needed. The Postgres primary sizing is the real limit, so reports and dashboards go to the replica.

---

## 9. Cost model (estimate; verify against current pricing before quoting)

| Driver                                            | Monthly volume (school months)               | Approx cost (USD)                                                                                                                           |
| ------------------------------------------------- | -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Workers requests (edge + jobs)                    | ~60–80M                                      | $5 base + ~$15–25                                                                                                                           |
| Workers CPU                                       | ~60M req × ~8 ms                             | ~$10                                                                                                                                        |
| Queues operations                                 | ~15–25M ops                                  | ~$6–10                                                                                                                                      |
| KV reads / writes                                 | ~60M / ~0.5M                                 | ~$25–35                                                                                                                                     |
| R2 storage + ops                                  | 0.5–1 TB (documents, photos, PDFs, archives) | ~$10–20                                                                                                                                     |
| Durable Objects                                   | chat, GPS, rate limiting                     | ~$10–30                                                                                                                                     |
| Hyperdrive                                        | included with Workers Paid                   | $0                                                                                                                                          |
| Workers Logs / Logpush / Analytics Engine         |                                              | ~$5–20                                                                                                                                      |
| **Cloudflare subtotal**                           |                                              | **~$90–160/month**                                                                                                                          |
| **Postgres (managed, 4–8 vCPU + replica + PITR)** | 60–150 GB                                    | **~$300–700/month** (largest infra cost)                                                                                                    |
| **SMS / WhatsApp**                                | 60k guardians × ~20 msgs/month ≈ 1.2M msgs   | **₹1.5–3 lakh/month**: the dominant cost overall; push/in-app first, WhatsApp/SMS for critical messages only (configurable per notice type) |
| Email (Resend/SES)                                | ~0.5M                                        | ~$50                                                                                                                                        |

Cost levers: in-app/push-first notification policy, aggressive KV/Cache for read traffic, R2 lifecycle (move archives to Infrequent Access), replica only during school hours if the provider supports autoscaling.

---

## 10. Design system (Gexart style)

Derived from the supplied Gexart logo (`/brand/gexart-logo.webp`): an orange → navy hexagonal "G" with a dark navy geometric wordmark.

| Token                       | Light                                                                  | Dark                  | Use                                      |
| --------------------------- | ---------------------------------------------------------------------- | --------------------- | ---------------------------------------- |
| `--brand-orange`            | `#F47B20`                                                              | `#FF8A3D`             | Primary accent, CTAs, focus ring         |
| `--brand-orange-soft`       | `#FDE7D6`                                                              | `#3A2414`             | Accent backgrounds                       |
| `--brand-navy`              | `#14213D`                                                              | `#C9D4EA`             | Headings, sidebar, primary text on light |
| `--brand-navy-deep`         | `#0E1729`                                                              | `#0B1220`             | Dark surfaces                            |
| `--surface` / `--surface-2` | `#FFFFFF` / `#F6F7FA`                                                  | `#0F1626` / `#151E31` | Cards / page                             |
| semantic                    | success `#16A34A`, warning `#D97706`, danger `#DC2626`, info `#2563EB` | dark-adjusted         | Status, AA-checked                       |

- Orange on white is used for large elements and icons only. For text-level primary buttons, white text sits on `#C85F10` (an AA-compliant darkened orange). Contrast is checked in CI with `axe`.
- **Typography**: **Sora** (display: geometric and wide, echoing the Gexart wordmark) for headings, stat numbers and the "EduGex" wordmark. **Inter** (UI: very legible at 12–14 px, tabular numerals for fees and marks tables) for everything else. Fallbacks are **Noto Sans Bengali / Noto Sans Devanagari** for i18n. All fonts are self-hosted via Fontsource, so there are no third-party requests.
- Radius 12 px for cards and 8 px for inputs, soft layered shadows, 4 px spacing scale, Framer Motion limited to 150–250 ms transitions and respecting `prefers-reduced-motion`.
- Per-school override: `--school-accent` and logo, applied only to the header and PDFs. EduGex chrome stays Gexart-branded ("EduGex by Gexart").

---

## 11. Phased roadmap & acceptance criteria

| Phase                           | Scope                                                                                                                                                                                                                                                                                                                                                                                | Acceptance criteria                                                                                                                                                                   |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **0 Plan**                      | This document, ADRs, decisions                                                                                                                                                                                                                                                                                                                                                       | Approved by stakeholder                                                                                                                                                               |
| **1 Foundation**                | Monorepo, CI/CD (dev/staging/prod + PR previews), wrangler configs, Hyperdrive + Postgres + migrations, partition helpers, RLS, design system + Storybook-lite gallery, auth (password + OTP + 2FA for admins + sessions/devices), tenancy, RBAC engine + role editor, audit log, cache layer, app shell + `Cmd+K`, tenant settings, seeder (configurable N up to 50k, all 20 roles) | All 20 roles log in and land on a placeholder permission-scoped dashboard; tenant-isolation suite green (app layer and RLS-only); seeding 50k completes; CI green; deploys to staging |
| **2 People & Academics**        | SIS (+50k CSV import via Workflow/Queues with progress), staff, class/section/subject, timetable with clash detection + substitutions, attendance (daily + period-wise, bulk, offline PWA), homework, materials                                                                                                                                                                      | 50k import < 10 min with progress and retry; attendance submit p95 < 800 ms under k6 morning scenario; offline mark → sync verified in Playwright                                     |
| **3 Exams & Results**           | Exam lifecycle, marks entry with lock/unlock and moderation, grading, report-card templates (CBSE/ICSE/WBBSE), PDF pipeline, pre-rendered result publishing                                                                                                                                                                                                                          | 50k report cards < 30 min; result-day k6: p95 < 400 ms with DB QPS < 50; marks tests (rounding, grace, moderation) pass                                                               |
| **4 Money**                     | Fee heads/structures/installments/concessions/fines, collection (online + offline), Razorpay test mode, ledger, receipts, refunds, reconciliation, expenses, Tally export, payroll + payslips                                                                                                                                                                                        | Webhook replay test: zero duplicates; ledger always balances (property tests); receipt series gapless under 50 concurrent payments                                                    |
| **5 Operations**                | Admissions CRM (kanban, public form), front office/security, transport (DO GPS + ETA alerts), hostel, library, inventory, health                                                                                                                                                                                                                                                     | Enquiry → enrolment flow E2E; live bus tracking for 200 vehicles in a load test                                                                                                       |
| **6 Communication & Analytics** | Notices with targeting, multi-channel fan-out, DO chat with moderation, PTM, events/gallery, read models, role dashboards, custom report builder, scheduled reports                                                                                                                                                                                                                  | Notice to 60k guardians completes with per-channel delivery stats; dashboards read only from read models                                                                              |
| **7 Platform & Hardening**      | Super Admin console (Access), plans/billing, flags, DLQ monitor, i18n scaffolding (bn/hi), a11y pass, security review, k6 at full scale, failure drills, runbooks, rollback guide                                                                                                                                                                                                    | Definition of Done in the brief, all items checked and evidenced in `docs/`                                                                                                           |

Each phase ends with: ERD + migrations + capacity model updated, tests (money/marks/attendance/permissions/isolation), typecheck + lint + test + build green, docs updated, and a conventional commit.

---

## 12. Risks & open items

| Risk                                                     | Mitigation                                                                                                                              |
| -------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| DB region far from users adds latency to each round trip | Host Postgres in Mumbai (`ap-south-1`); enable Smart Placement so the Worker runs near the DB; keep round trips ≤ 3 per read            |
| Hyperdrive cache leaking tenant data                     | Caching disabled on the tenant config; cached config only for explicit-param queries (see §5.4)                                         |
| Messaging cost blow-up                                   | Channel policy per notice type, per-tenant monthly caps, cost dashboard                                                                 |
| PDF CPU cost at 50k                                      | pdf-lib templates (not headless Chrome); Browser Rendering only for rare custom HTML templates                                          |
| Provider SDKs needing Node                               | Adapters use plain `fetch` and WebCrypto only (checked by a bundle test that fails on `node:` imports beyond `nodejs_compat` allowlist) |
| Data-protection (minors, DPDP Act 2023)                  | Guardian consent records, purpose tags on PII fields, access/erasure request workflow, encrypted health data, India-region DB           |
