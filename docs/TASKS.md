# EduGex task ledger

Legend: `[ ]` todo · `[~]` in progress / partial (see note) · `[x]` done (tested, quality gate green) · `[!]` blocked on something only the owner can provide (see BLOCKERS.md)

## Phase 1: Foundation

- [x] T1.1 Monorepo scaffold, TypeScript strict, ESLint, Prettier, Husky, conventional commits
- [x] T1.2 Wrangler configs and bindings for dev/staging/prod; domain from a single config value _(configs for dev/staging/prod validated by wrangler dry-run; resource IDs are placeholders until provisioning (BLOCKERS))_
- [x] T1.3 Drizzle schema foundation + migrations, RLS with transaction-local tenant context, partition helpers
- [x] T1.4 Tenant-scoped data-access layer; tenant-isolation and pooled-connection leak tests
- [x] T1.5 Better Auth: credentials, parent OTP, sessions, password reset, admin 2FA, devices, Turnstile _(password, phone OTP, sessions/devices, reset, TOTP enrolment UI, Turnstile widget + server check; tested)_
- [x] T1.6 RBAC engine: roles, permissions, custom roles, KV permission cache, route and UI guards _(engine, custom roles + editor UI, overrides, KV cache, route and UI guards)_
- [x] T1.7 Immutable audit log + viewer _(append-only (DB trigger), API + UI viewer)_
- [x] T1.8 Design system (Gexart style) _(tokens, light/dark, primitives, virtualized table, command palette, charts, empty states, skeletons)_
- [x] T1.9 App shell: role-aware nav, branded login, per-school branding, i18n scaffolding _(role-aware nav, split-screen login, school accent, en/bn/hi scaffolding; bundle splitting tracked in T7.2)_
- [x] T1.10 Queue framework: typed messages, chunking, idempotency, retry/DLQ, job progress + UI _(typed envelopes, chunking, idempotent claim/complete in one txn, backoff retry, DLQ to partial, outbox relay, job API + progress UI; tested)_
- [~] T1.11 Caching layer (KV + Cache API) with invalidation _(versioned KV cache + invalidation done; Cache API layer with result publishing)_
- [x] T1.12 Tenant and settings module _(API + UI for profile, modules, branches, years/terms, classes/sections, subjects, grading, holidays, houses, number series)_
- [x] T1.13 Seed script (default 2,000 students; flag for 50,000), users for all 20 roles _(deterministic seeder, default 2,000 students, --students 50000 tested (50k in 26.5 s on PGlite), 20 role accounts; modules plug in seed steps)_
- [~] T1.14 CI/CD to Cloudflare with previews, staging, production, rollback guide _(ci/preview/deploy workflows, gradual rollout, provisioning script, DEPLOY.md + rollback guide written; not yet executed: needs GitHub repo + Cloudflare/Supabase accounts (BLOCKERS))_

## Phase 2: People & Academics

- [~] T2.1 SIS _(API done and tested: admission w/ dup detection, guardians + parent OTP logins, encrypted Aadhaar/medical, docs in R2, timeline, scoped access; UI pending)_
- [ ] T2.2 Bulk import/export via Queues (50k CSV)
- [ ] T2.3 Promotion, TCs, QR ID cards (batch PDF)
- [~] T2.4 Staff/HR profiles, contracts, documents _(API done and tested: profiles, encrypted PAN/Aadhaar/bank, contracts, documents, sign-in creation; UI pending)_
- [~] T2.5 Class-subject-teacher mapping and workload _(API done and tested: bulk mapping, teacher workload, electives; UI pending)_
- [ ] T2.6 Timetable builder, clash detection, substitutions, publishing
- [ ] T2.7 Attendance (student daily/period, staff, offline PWA, summaries, alerts)
- [ ] T2.8 Syllabus, lesson plans, review flow
- [ ] T2.9 Homework with submissions and grading
- [ ] T2.10 Study material; online tests with auto-grading

## Phase 3: Exams & Results

- [ ] T3.1 Exam types, schemes, weightage, grading, co-scholastic
- [ ] T3.2 Datesheets, seating, admit cards
- [ ] T3.3 Marks entry with lock/unlock, moderation, grace
- [ ] T3.4 Result computation, ranks, re-evaluation
- [ ] T3.5 Template-driven report cards (CBSE, WBBSE, then ICSE); bulk PDF pipeline
- [ ] T3.6 Result publishing (pre-rendered, cached, fan-out)
- [ ] T3.7 Exam analytics

## Phase 4: Money

- [ ] T4.1 Fee heads, structures, installments, concessions, late fines
- [ ] T4.2 Fee collection, receipts PDF, gapless receipt numbers
- [ ] T4.3 Razorpay orders, webhooks, refunds, reconciliation
- [ ] T4.4 Dues read model; reminders via Cron + Queues
- [ ] T4.5 Expenses, ledger, daily collection, Tally/CSV export
- [ ] T4.6 Payroll runs, payslips, statutory fields
- [ ] T4.7 Parent fee portal and history

## Phase 5: Operations

- [ ] T5.1 Admissions CRM
- [ ] T5.2 Front office and security
- [ ] T5.3 Transport with live GPS DOs
- [ ] T5.4 Hostel
- [ ] T5.5 Library
- [ ] T5.6 Inventory/store
- [ ] T5.7 Health and wellbeing
- [ ] T5.8 Events, clubs, sports, certificates, alumni

## Phase 6: Communication & Analytics

- [ ] T6.1 Notices with targeting and read receipts
- [ ] T6.2 Messaging adapters, template registry, budgets, quiet hours, dedupe, fan-out
- [ ] T6.3 Moderated parent-teacher chat (DOs)
- [ ] T6.4 PTM, event calendar, gallery, emergency broadcast
- [ ] T6.5 Dashboard read models
- [ ] T6.6 Dashboards for all 20 roles
- [ ] T6.7 Custom report builder, scheduled email reports

## Phase 7: Platform, Hardening & Scale

- [ ] T7.1 Super Admin console
- [ ] T7.2 PWA polish and offline
- [ ] T7.3 i18n (en complete, bn/hi scaffolding)
- [ ] T7.4 Accessibility and responsive audit
- [ ] T7.5 Security review, DPDP workflows, data residency
- [ ] T7.6 Playwright E2E critical flows
- [ ] T7.7 k6 load tests at 50k against staging
- [ ] T7.8 Failure drills and runbooks
- [ ] T7.9 Docs (README, DEPLOY, role guides, API, cost)
- [ ] T7.10 Final verification against Definition of Done
