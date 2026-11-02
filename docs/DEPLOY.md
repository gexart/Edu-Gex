# Deploying EduGex

Two Workers per environment: **edugex-jobs** (queues, crons, Workflows) and **edugex-edge** (SPA + API + Durable Objects). Environments are `dev` (local), `staging` and `production`, defined in each `wrangler.jsonc`. Accounts you must create first are listed in [BLOCKERS.md](BLOCKERS.md).

## 1. One-time setup per environment

1. **Database (Supabase, Mumbai).** Create the project, then run the migrations as the owner:
   ```bash
   DATABASE_URL_ADMIN='postgres://postgres:<pw>@db.<ref>.supabase.co:5432/postgres' pnpm --filter @edugex/db migrate
   ```
   Then give the API role a password (owner SQL): `alter role edugex_api login password '<strong>';`
2. **Cloudflare resources.**
   ```bash
   HYPERDRIVE_ORIGIN_URL='postgres://edugex_api:<pw>@db.<ref>.supabase.co:5432/postgres' \
   HYPERDRIVE_REPLICA_URL='postgres://edugex_api:<pw>@<replica-host>:5432/postgres' \
   pnpm cf:provision staging
   ```
   Paste the printed IDs over the `REPLACE_*` values in `apps/edge/wrangler.jsonc` and `apps/jobs/wrangler.jsonc`. The primary Hyperdrive config is created with `--caching-disabled`. **Never enable caching on it** (tenant isolation, ADR-database).
3. **Secrets.** Set each one with `pnpm --filter @edugex/edge exec wrangler secret put <NAME> --env staging` (and the same for `@edugex/jobs` where marked):

| Secret                                                              | Worker     | Purpose                                                                                                                  |
| ------------------------------------------------------------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------ |
| `BETTER_AUTH_SECRET`                                                | edge       | Session signing (32+ random chars)                                                                                       |
| `FILES_SIGNING_KEY`                                                 | edge       | HMAC for signed file URLs                                                                                                |
| `FIELD_ENCRYPTION_KEY`                                              | edge, jobs | Master key for Aadhaar/PAN/bank/medical encryption. **Back it up offline; losing it makes encrypted fields unreadable.** |
| `TURNSTILE_SECRET`, `TURNSTILE_SITE_KEY`                            | edge       | Captcha on login/OTP/public forms                                                                                        |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` | edge, jobs | Payments                                                                                                                 |
| `MSG91_AUTH_KEY`, `MSG91_OTP_TEMPLATE_ID`                           | edge, jobs | SMS / OTP (DLT-registered)                                                                                               |
| `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`                        | jobs       | WhatsApp Cloud API                                                                                                       |
| `RESEND_API_KEY`, `EMAIL_FROM`                                      | edge, jobs | Email                                                                                                                    |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`                             | edge, jobs | Web push                                                                                                                 |
| `SANDBOX_RECIPIENTS`                                                | edge, jobs | Staging only: comma-separated allow-list                                                                                 |
| `ACCESS_AUD`, `ACCESS_TEAM_DOMAIN`                                  | edge       | Cloudflare Access on `admin.`                                                                                            |

4. **GitHub.** Repository secrets: `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`. Environment secrets (`staging`, `production`): `DATABASE_URL_ADMIN`. Give the `production` environment required reviewers.

## 2. Day-to-day

| Event                           | What happens ([.github/workflows](../.github/workflows))                                                                                                                            |
| ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Pull request                    | `ci.yml`: format, typecheck, lint, all tests, web build, Worker dry-run bundles. `preview.yml`: uploads a preview version (staging bindings, no live traffic) and comments its URL. |
| Merge to `main`                 | `deploy.yml` → staging: tests → DB migrations → D1 migrations → web build → jobs Worker → edge Worker → health check.                                                               |
| Tag `v*` or manual "production" | Same, gated by reviewers, then a **gradual rollout**: the new edge version gets 10% of traffic, the smoke test runs, then 100%.                                                     |

Migrations always run **before** code and must be backward compatible (expand → migrate → contract). Never drop or rename a column in the same release that stops using it.

## 3. Rollback

- **Code (seconds):** roll the edge Worker back to the previous version:
  ```bash
  pnpm --filter @edugex/edge exec wrangler rollback --env production
  ```
  Or pick a specific one: `wrangler versions list --env production`, then `wrangler versions deploy <id>@100% --env production --yes`. Roll the jobs Worker back the same way if the bad release touched consumers.
- **During a canary:** `wrangler versions deploy <previous-id>@100% --env production --yes` sends all traffic back at once.
- **Database:** migrations are forward-only. To undo a bad migration, ship a new corrective migration. For data corruption, use Supabase point-in-time recovery to a new project, verify it, then switch the Hyperdrive origin (`wrangler hyperdrive update <id> --origin-host ...`). See `docs/runbooks/restore.md`.
- **Queues:** messages are idempotent by design. After a rollback, failed chunks can be retried from Administration → Background jobs.

## 4. Local development

```bash
pnpm install
cp apps/edge/.dev.vars.example apps/edge/.dev.vars
cp apps/jobs/.dev.vars.example apps/jobs/.dev.vars
# Postgres 15+ running locally, with migrations applied (DATABASE_URL_ADMIN=... pnpm --filter @edugex/db migrate)
pnpm --filter @edugex/web build && pnpm --filter @edugex/edge dev   # http://localhost:8787
pnpm --filter @edugex/web dev                                       # Vite dev server, proxies /api to 8787
```
