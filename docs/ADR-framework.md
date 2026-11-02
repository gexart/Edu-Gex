# ADR: Application framework

- Status: Accepted
- Date: 2026-11-02

## Decision

**Hono API Worker + Vite/React SPA served as Workers static assets**, with typed Hono RPC (`hc<AppType>`) between them. Next.js (OpenNext or vinext) is not used.

## Why

- **Everything is behind login.** An ERP gains almost nothing from SSR or SEO. The only public surfaces (admission form, school microsite) are small and can be static SPA routes or pre-rendered pages.
- **Bundle and cold start.** A Hono Worker stays well inside the 1 s startup and keeps per-request CPU low. A Next.js server bundle on Workers is larger and adds a framework layer between us and the platform primitives we use heavily (Queues, DOs, Workflows, Hyperdrive bindings).
- **One Worker, one deploy for the request path.** Static assets with `not_found_handling: "single-page-application"` serve the SPA. `/api/*` is handled by Hono in the same Worker, so there are no CORS issues and cookies are same-origin.
- **End-to-end types without codegen.** Hono RPC infers request and response types from Zod validators. tRPC was considered, but Hono RPC keeps plain REST URLs, which suits webhooks, k6 scripts and third-party integrations.
- **PWA and offline.** A Vite SPA with `vite-plugin-pwa` (Workbox) gives full control over offline attendance caching and background sync.

## Alternatives

- Next.js via `@opennextjs/cloudflare` / vinext: rejected for the reasons above. Reconsider for a marketing site, which can be separate.
- Remix/React Router v7 on Workers: viable, but loaders/SSR add complexity we don't need.

## Consequences

- The client bundle must be route-split (TanStack Router file routes + lazy modules per role) so a parent on a phone downloads only their area. Budget: under 200 KB gzip JS on the initial parent/student route.
- SEO-dependent pages (if any) are built later as static HTML.
