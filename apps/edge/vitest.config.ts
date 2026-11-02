import { defineConfig } from 'vitest/config';

// Route/API tests run in Node against PGlite with the real Hono app and Better Auth.
// `cloudflare:workers` is only needed by Durable Object classes, which these tests don't load.
export default defineConfig({
  test: { include: ['test/**/*.test.ts'], testTimeout: 30_000, hookTimeout: 60_000, pool: 'forks' },
});
