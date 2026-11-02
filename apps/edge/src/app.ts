import { hosts } from '@edugex/config';
import { Hono, type Context } from 'hono';
import { secureHeaders } from 'hono/secure-headers';
import { ZodError } from 'zod';
import { ApiError, forbidden, tooMany } from './lib/errors';
import { loadSession, resolveTenant } from './middleware/context';
import { mountRoutes } from './routes';
import type { AppEnv, Deps } from './types';

export type DepsFactory = (c: Context<AppEnv>) => Deps | Promise<Deps>;

const UNSAFE = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

/** Same-origin check for state-changing API calls (CSRF defence alongside SameSite cookies). */
function originAllowed(c: Context<AppEnv>): boolean {
  const origin = c.req.header('origin');
  if (!origin) return c.req.header('sec-fetch-site') !== 'cross-site';
  const self = new URL(c.req.url);
  const o = new URL(origin);
  if (o.host === self.host) return true;
  const d = c.get('deps').domain;
  const h = hosts(d);
  return (
    o.protocol === 'https:' &&
    (o.host === h.app || o.host === h.admin || o.host.endsWith(`.${d.portal}`))
  );
}

export function createApp(makeDeps: DepsFactory) {
  const app = new Hono<AppEnv>();

  app.use('*', async (c, next) => {
    c.set('requestId', c.req.header('cf-ray') ?? crypto.randomUUID());
    c.set('deps', await makeDeps(c));
    try {
      await next();
    } finally {
      const d = c.get('deps');
      if (d.cleanup) d.defer(d.cleanup());
    }
    c.header('x-request-id', c.get('requestId'));
  });

  app.use(
    '*',
    secureHeaders({
      contentSecurityPolicy: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", 'https://challenges.cloudflare.com'],
        frameSrc: ['https://challenges.cloudflare.com'],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", 'data:', 'blob:'],
        connectSrc: ["'self'", 'wss:'],
        fontSrc: ["'self'"],
        frameAncestors: ["'none'"],
      },
      strictTransportSecurity: 'max-age=63072000; includeSubDomains; preload',
      referrerPolicy: 'strict-origin-when-cross-origin',
      permissionsPolicy: { camera: ['self'], geolocation: ['self'], microphone: [] },
    }),
  );

  app.use('/api/*', async (c, next) => {
    if (UNSAFE.has(c.req.method) && !originAllowed(c))
      throw forbidden('Cross-site request blocked');
    await next();
  });

  // Coarse per-IP limit on auth endpoints; WAF rate-limiting rules sit in front of this.
  app.use('/auth/*', async (c, next) => {
    if (c.req.method === 'POST') {
      const ip = c.req.header('cf-connecting-ip') ?? 'local';
      const r = await c.get('deps').limiter.hit(`auth:ip:${ip}`, 30, 300);
      if (!r.ok) throw tooMany(r.retryAfter);
    }
    await next();
  });

  app.use('/api/*', resolveTenant, loadSession);
  app.use('/auth/*', resolveTenant);
  app.on(['GET', 'POST'], '/auth/*', (c) => c.get('deps').auth.handler(c.req.raw));

  mountRoutes(app);

  app.notFound((c) => c.json({ error: { code: 'not_found', message: 'Not found' } }, 404));

  app.onError((err, c) => {
    if (err instanceof ApiError) {
      return c.json(
        { error: { code: err.code, message: err.message, details: err.details } },
        err.status,
      );
    }
    if (err instanceof ZodError) {
      return c.json(
        { error: { code: 'bad_request', message: 'Validation failed', details: err.issues } },
        400,
      );
    }
    console.error(
      JSON.stringify({
        level: 'error',
        requestId: c.get('requestId'),
        msg: String(err),
        stack: (err as Error).stack,
      }),
    );
    return c.json(
      {
        error: { code: 'internal', message: 'Something went wrong', requestId: c.get('requestId') },
      },
      500,
    );
  });

  return app;
}

export type App = ReturnType<typeof createApp>;
