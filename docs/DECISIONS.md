# Decisions & defaults

Defaults assumed so work can proceed. Items marked **(Q)** are open questions for the stakeholder. The default applies until it is answered.

## Open questions

| #   | Question                                                                                                                                                      | Default if unanswered                                                                                                                                                                                                                                                                                                                                                    |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Q1  | Brand assets: only the Gexart logo was supplied (`/brand/gexart-logo.webp`). Is there a brand guide (exact hex values, fonts, SVG logo, EduGex product mark)? | Palette sampled from the logo (orange `#F47B20`, navy `#14213D`), Sora + Inter, and an "EduGex" wordmark set in Sora next to the Gexart hex mark                                                                                                                                                                                                                         |
| Q2  | Postgres provider and region                                                                                                                                  | **Neon** if it offers an India region, otherwise **Supabase (Mumbai, ap-south-1)**. Must have read replicas, PITR and per-PR branches                                                                                                                                                                                                                                    |
| Q3  | Vendors: payment, SMS, WhatsApp, email                                                                                                                        | Razorpay (test mode), MSG91 (SMS, DLT-registered templates), WhatsApp Cloud API (Meta) direct, Resend (email). All behind adapters                                                                                                                                                                                                                                       |
| Q4  | Boards to support first                                                                                                                                       | CBSE + WBBSE report-card templates first, ICSE next. Grading schemes configurable                                                                                                                                                                                                                                                                                        |
| Q5  | Domain / DNS                                                                                                                                                  | **Answered 2026-11-02:** everything runs on the EduGex domain, with its DNS zone on Cloudflare (TLD to confirm; `edugex.in` assumed). Tenants at `<slug>.edugex.in`, API same-origin under `/api`, console at `console.edugex.in` behind Access, assets/PDF links at `files.edugex.in` (R2 custom domain). Schools' own custom domains are out of scope unless requested |

## Decisions

| Area                 | Decision                                                                                                             |
| -------------------- | -------------------------------------------------------------------------------------------------------------------- |
| Framework            | Hono Worker + Vite React SPA (see ADR-framework)                                                                     |
| Database             | Postgres via Hyperdrive; tenant config has caching disabled (see ADR-database)                                       |
| ORM                  | Drizzle + postgres.js (see ADR-orm)                                                                                  |
| Background           | Workflows orchestrate, Queues fan out, DOs for realtime/counters (see ADR-queues)                                    |
| Auth                 | Better Auth; OTP for parents, password + TOTP for staff (see ADR-auth)                                               |
| Package manager      | pnpm workspaces + Turborepo (pnpm 11 available locally)                                                              |
| Runtime target       | `compatibility_date` pinned at Phase 1 start, `nodejs_compat` flag on                                                |
| IDs                  | UUIDv7                                                                                                               |
| Money                | integer paise (`bigint`); currency INR only at launch                                                                |
| Time zone            | Stored UTC; displayed and scheduled in `Asia/Kolkata` (per-school setting)                                           |
| Academic year        | April–March default (configurable per school)                                                                        |
| Attendance           | One `attendance_day` row per student per day with a per-period code string; period-level authorship log is opt-in    |
| PDF                  | pdf-lib templates rendered in Queue consumers; Browser Rendering only for optional custom HTML templates             |
| Receipt numbers      | Postgres `number_series` row lock in the payment transaction (gapless), per school + series + financial year         |
| Router (SPA)         | TanStack Router (file-based, typed search params)                                                                    |
| Charts               | Recharts (lazy-loaded)                                                                                               |
| Error reporting      | Sentry via `toucan-js` (Workers-compatible); can be swapped for any Sentry-compatible endpoint                       |
| Notifications policy | In-app + web push by default; WhatsApp/SMS only for notice types flagged critical (absence, fee due, emergency, OTP) |
| i18n                 | `i18next` with English at launch; Bengali/Hindi namespaces scaffolded in Phase 7                                     |
| Accessibility        | WCAG 2.2 AA, axe checks in Playwright                                                                                |
| Local dev            | `wrangler dev` (Miniflare) + Postgres in Docker (`docker compose up db`). Hyperdrive uses `localConnectionString`    |
| Environments         | `dev` (local), `staging`, `production`; preview Worker versions per PR + DB branch                                   |
