# ADR: Authentication and sessions

- Status: Accepted
- Date: 2026-11-02

## Decision

**Better Auth** on the Hono Worker with the Drizzle (Postgres) adapter, running in Workers via `nodejs_compat`.

| Concern              | Choice                                                                                                                                                                                                                                                                                                                                |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Staff/admin login    | Email or username + password. Better Auth's default hasher (scrypt, pure JS) is benchmarked in Phase 1. If it exceeds about 50 ms CPU per login, switch to **PBKDF2-SHA256 (600k iterations) via native WebCrypto**, the OWASP-listed alternative. Argon2id is rejected because it needs WASM and is too memory/CPU heavy per isolate |
| Parent/student login | Phone **OTP** (SMS/WhatsApp) as primary, password optional. Students under 13 log in with a school-issued username + PIN; guardians manage it                                                                                                                                                                                         |
| 2FA                  | TOTP, mandatory for School Admin, Accountant, HR/Payroll, IT Admin and Exam Controller; optional for others                                                                                                                                                                                                                           |
| Sessions             | Opaque session ID in an `HttpOnly; Secure; SameSite=Lax` cookie, scoped to the tenant host. Session row in Postgres, cached in KV for 60 s. 30-day sliding expiry for parents/students, 12 h for staff, 30 min idle for privileged roles                                                                                              |
| CSRF                 | SameSite cookies + a double-submit token header on state-changing requests + `Origin` check                                                                                                                                                                                                                                           |
| Abuse                | Turnstile on login, OTP request and password reset. `RateLimiter` DO: 5 OTP requests per phone per hour and 10 login failures per account per 15 min (lockout with backoff). WAF rate-limiting rules per IP                                                                                                                           |
| Device management    | `device` table. Users can view and revoke sessions, and admins can force-logout                                                                                                                                                                                                                                                       |
| Super Admin          | Separate hostname behind **Cloudflare Access** (SSO + hardware key). The app still verifies the Access JWT (`Cf-Access-Jwt-Assertion`) and applies its own RBAC                                                                                                                                                                       |
| Impersonation        | Platform role only; time-boxed to 30 min; an immutable audit entry; a visible banner; write actions require the impersonation reason to be recorded                                                                                                                                                                                   |

## Alternatives

- Auth.js: fewer built-in features we need (OTP, 2FA, session listing, organizations) and more glue code.
- A hosted IdP (Clerk/Auth0): per-MAU pricing at about 114k users is expensive, and it puts minors' identity data with a third party outside India.

## Consequences

- We own the password hashing CPU budget, and the hash parameters are benchmarked in Phase 1.
- OTP delivery cost counts toward messaging spend, so long sessions and a remembered-device option keep OTPs rare.
