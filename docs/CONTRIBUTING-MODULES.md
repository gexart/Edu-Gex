# Building an EduGex module

Read `docs/PLAN.md`, `docs/DECISIONS.md` and the ADRs first. This page is the contract for module work. Follow it exactly so modules merge cleanly.

## File ownership (do not edit files you don't own)

Each module already has placeholder files, registered everywhere they need to be. **Only edit your own files.** Shared registration files (`routes/index.ts`, `modules/index.ts`, `schema/index.ts`, `handlers/index.ts`, `pdf/index.ts`), `docs/TASKS.md` and other modules' files are off-limits. If you truly need a shared change (for example, a new permission), stop and describe it in your final report instead.

| Module key | Migrations  | Schema                 | Edge routes                                                            | Web module                                                             | Jobs                                                                                                                     | PDF                               |
| ---------- | ----------- | ---------------------- | ---------------------------------------------------------------------- | ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ | --------------------------------- |
| attendance | `0010–0019` | `schema/attendance.ts` | `attendance.ts` (`/api/attendance`), `timetable.ts` (`/api/timetable`) | `modules/attendance`                                                   | `handlers/attendance.ts`                                                                                                 | —                                 |
| learning   | `0020–0029` | `schema/learning.ts`   | `learning.ts` (`/api/learning`)                                        | `modules/learning`                                                     | `handlers/learning.ts`                                                                                                   | —                                 |
| exams      | `0030–0039` | `schema/exams.ts`      | `exams.ts` (`/api/exams`)                                              | `modules/exams`                                                        | `handlers/exams.ts` + `ReportCardWorkflow`, `ResultPublishWorkflow` in `apps/jobs/src/workflows.ts` (only those classes) | `report-card.ts`, `admit-card.ts` |
| fees       | `0040–0049` | `schema/fees.ts`       | `fees.ts`, `payroll.ts`, `razorpay-webhook.ts` (`/webhooks/razorpay`)  | `modules/fees`                                                         | `handlers/fees.ts` + `PayrollWorkflow`                                                                                   | `receipt.ts`, `payslip.ts`        |
| admissions | `0050–0059` | `schema/admissions.ts` | `admissions.ts`, `frontoffice.ts`, `events.ts`                         | `modules/admissions`                                                   | `handlers/admissions.ts`                                                                                                 | —                                 |
| transport  | `0060–0069` | `schema/transport.ts`  | `transport.ts`, `hostel.ts`                                            | `modules/transport`                                                    | `handlers/transport.ts`                                                                                                  | —                                 |
| library    | `0070–0079` | `schema/library.ts`    | `library.ts`, `inventory.ts`, `wellbeing.ts` (`/api/wellbeing`)        | `modules/library`                                                      | `handlers/library.ts`                                                                                                    | —                                 |
| comms      | `0080–0089` | `schema/comms.ts`      | `comms.ts` (`/api/comms`)                                              | `modules/comms`                                                        | `handlers/comms.ts`                                                                                                      | —                                 |
| peopleops  | `0090–0099` | `schema/peopleops.ts`  | `people-ops.ts` (`/api/people-ops`)                                    | `modules/people` (also the UI for students, staff and subject mapping) | `handlers/peopleops.ts` + `ImportWorkflow`, `PromotionWorkflow`                                                          | `id-card.ts`, `tc.ts`             |

You may add new files inside your own directories, for example `apps/edge/src/routes/fees/*.ts`, `apps/web/src/modules/fees/*.tsx`, `apps/edge/test/fees*.test.ts`, `apps/jobs/test/fees*.test.ts` and `packages/core/src/fees/*.ts`. Any shared pure logic goes in `packages/core/src/<module>/` and is imported by path (`@edugex/core/src/...` is not exported, so use relative imports from your own files, or ask for an export in your report).

## Database

- Hand-written SQL migrations live in `packages/db/migrations/NNNN_name.sql` within your number range. They are applied in filename order.
- Every tenant table has `school_id uuid not null references school(id)` and ends with `select enable_tenant_rls('<table>');`. Use `enable_tenant_rls('<t>', true)` for append-only tables.
- Primary keys are `uuid` and generated in app code with `newId()` (UUIDv7). Money is `bigint` paise, never float. Marks are `numeric(6,2)`.
- Large time-series tables are range-partitioned with a `<t>_default` partition, and registered in `partition_policy` (see `0003_people.sql` `student_timeline`). A partitioned table's PK must include the partition key.
- Composite indexes lead with `school_id`. Index every FK and every list filter.
- Mirror every table in your `schema/<key>.ts` (Drizzle, same style as `schema/people.ts`). `schema-drift.test.ts` checks column names and nullability automatically.

## API (apps/edge)

- Copy the patterns in `routes/students.ts`, `routes/staff.ts`, `routes/settings.ts` and `lib/resource.ts`.
- Start every router with `.use('*', requireMember)` and guard each route with `requirePerm('<module.action>', minScope)`. The permission catalogue is in `packages/core/src/permissions.ts`.
- **All DB access goes through `withTenant(c.get('deps').db, tenantCtx(c), fn, { readOnly })`.** Use `{ readOnly: true }` for reads.
- Narrow non-school scopes (section/children/self) with `services/scopes.ts` (`studentIdFilter`, `studentScope`) and `member.sectionIds` / `childStudentIds`.
- Validate input with Zod at every boundary. Lists use keyset paging (`keyset()` + `page()`). `OFFSET` is banned.
- Every sensitive write calls `audit(tx, c, {...})` in the same transaction.
- Use `allocateNumber()` for gapless numbers, `queueNotification()` for notifications (never send SMS/email directly), `postCharge()` to bill a student via the fees module, `emit()` for outbox events, `createJob()` + queue chunks for bulk work, and `signFileUrl()` for R2 downloads.
- Workers rules: no Node-only APIs (fs, Buffer-heavy libs, native modules) in request code. Keep request CPU small and push bulk work to queues.

## Background work (apps/jobs)

- `registerHandler('<type>', handler)` and `withChunk(deps, env, tx => ...)` for idempotent chunks. See `apps/jobs/test/runtime.test.ts`.
- Message types live in `packages/core/src/messages.ts`. You can't edit it, so reuse `import.chunk`, `pdf.render`, `readmodel.update`, `notify.*` and `payments.webhook`. If you need a new type, report it.
- `registerCron(cron, task)` with the crons in `apps/jobs/src/crons.ts`.

## Web (apps/web)

- Export a `defineModule({ key, nav, pages })` from your module `index.tsx`. Pages are guarded by `perm` and `module` (school module toggle key).
- Use `@edugex/ui` components and `ResourcePage` for CRUD screens. The Gexart look comes from the tokens, so don't hard-code colours. Make every page usable at 360 px wide, keyboard-navigable and labelled (WCAG AA).
- Dashboard widgets: `registerWidget({ id, roles, order, render })` from `modules/core`.
- Keep heavy pages lazy: `component: lazy(() => import('./SomePage'))` wrapped in `Suspense`.

## Tests (required; the gate must be green before each commit)

- API tests: `apps/edge/test/<module>*.test.ts` using `test/harness.ts` (`createHarness`, `seedSchool`, `seedUser`, `login`, `json`).
- Job tests: `apps/jobs/test/<module>*.test.ts` using `test/harness.ts`.
- Pure logic: unit tests next to it.
- **Must test:** money (rounding, allocation, ledger balance, idempotent webhooks), marks/grades, attendance, permissions (a forbidden role gets 403) and tenant isolation (school B can't see A's rows).
- Run `pnpm -s typecheck && pnpm -s lint && pnpm -s test` from the repo root before every commit. Use conventional commits with headers of 100 characters or fewer. Never use `--no-verify`.

## Honesty

Never claim something works if it isn't tested. If you stub something (an external API that needs credentials), keep it behind an interface, say so in code comments, and list it in your final report.
