import { Hono } from 'hono';
import type { AppEnv } from '../types';

/** Unauthenticated, non-sensitive client config (site keys are public by design). */
export const publicRoutes = new Hono<AppEnv>();

publicRoutes.get('/config', (c) => {
  const tenant = c.get('tenant');
  return c.json({
    turnstileSiteKey: c.get('deps').publicConfig.turnstileSiteKey ?? null,
    school: tenant
      ? { name: tenant.name, slug: tenant.slug, accent: tenant.branding.accent ?? null }
      : null,
  });
});
