# Blockers: accounts and values only the owner can provide

Everything below is stubbed behind an interface so the code runs locally without it. Each item
says where the value goes. Nothing here is a code task.

## TODO(user): Cloudflare

- [ ] Cloudflare account with **Workers Paid** (Queues, Hyperdrive, Workflows and DO SQLite need it).
- [ ] `edugex.com` zone active on Cloudflare (nameservers switched).
- [ ] API token for CI with: Workers Scripts:Edit, Workers KV:Edit, Workers R2:Edit, D1:Edit, Queues:Edit, Hyperdrive:Edit, Workflows:Edit, Zone:Workers Routes:Edit, Account Analytics:Read. Store as GitHub secret `CLOUDFLARE_API_TOKEN`, plus `CLOUDFLARE_ACCOUNT_ID`.
- [ ] Run `pnpm cf:provision staging` and `pnpm cf:provision production` (creates KV, R2, D1, Queues + DLQs, Hyperdrive configs) and paste the printed IDs over the `REPLACE_*` placeholders in `apps/edge/wrangler.jsonc` and `apps/jobs/wrangler.jsonc`.
- [ ] Cloudflare Access application for `admin.edugex.com` (Zero Trust → Access → Applications), with the Gexart team's IdP. Put the Access audience tag in secret `ACCESS_AUD` and the team domain in `ACCESS_TEAM_DOMAIN`.
- [ ] Turnstile widget (Managed) for `*.edugex.com`: secret → `TURNSTILE_SECRET`, site key → `TURNSTILE_SITE_KEY`.

## TODO(user): Supabase (Postgres)

- [ ] Supabase project in **ap-south-1 (Mumbai)**; compute XL recommended for 50k students (DECISIONS.md).
- [ ] Enable the PITR add-on (14 days recommended) and one read replica.
- [ ] Run migrations as the owner: `DATABASE_URL_ADMIN=... pnpm --filter @edugex/db migrate`.
- [ ] Give the API role a login password: `alter role edugex_api login password '...'` (owner SQL). Use the **direct** connection string (port 5432) with user `edugex_api` when creating the Hyperdrive configs. Create `HYPERDRIVE` with `--caching-disabled`.

## TODO(user): Payments

- [ ] Razorpay account (test mode first): `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`; webhook URL `https://api.edugex.com/webhooks/razorpay` with secret `RAZORPAY_WEBHOOK_SECRET` (events: payment.captured, payment.failed, refund.processed, order.paid).
- [ ] Live mode needs Razorpay KYC for the school's or Gexart's entity.

## TODO(user): Messaging compliance (India)

- [ ] **TRAI DLT registration** (via a DLT portal such as Jio, Airtel, Vodafone Idea or BSNL): Principal Entity ID, sender ID/header (6 characters, e.g. `EDUGEX`), and each SMS template registered with its variables. Enter the entity ID, header and every **DLT template ID** in EduGex → Messaging → Templates. The sender refuses any SMS template without an approved DLT ID.
- [ ] **MSG91** account linked to the DLT entity: `MSG91_AUTH_KEY`; OTP template ID → `MSG91_OTP_TEMPLATE_ID`.
- [ ] **Meta WhatsApp Cloud API**: Meta Business Manager, **business verification**, a WhatsApp Business Account, a registered phone number, and a permanent system-user token → `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`. Submit utility templates (absence alert, fee reminder, result published, notice) for approval and enter their template names + language in EduGex → Messaging → Templates.
- [ ] **Resend**: verify the sending domain `edugex.com` (SPF/DKIM DNS records on Cloudflare) → `RESEND_API_KEY`, `EMAIL_FROM`.
- [ ] Web push VAPID keys: run `pnpm --filter @edugex/edge vapid` → `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`.

## TODO(user): Monitoring

- [ ] Sentry-compatible DSN → `SENTRY_DSN` (optional).

## Things that cannot be done without the above

- Deploying to staging/production (T1.14 deploy step), the k6 run against staging (T7.7) and the live failure drills (T7.8) need the Cloudflare and Supabase items.
