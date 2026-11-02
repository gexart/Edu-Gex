import { transactional, type DeliveryMode } from '@edugex/adapters';
import { domainConfig } from '@edugex/config';
import { createDb } from '@edugex/db';
import { createApp } from './app';
import { createAuth } from './auth/auth';
import { r2Files } from './lib/files';
import { queuesFromEnv } from './lib/queues';
import type { Deps } from './types';

export { RateLimiter, TenantBudget } from './do/rate-limiter';
export { RealtimeRoom, JobProgress } from './do/realtime';

/**
 * Production wiring: bindings → Deps. A new postgres client is created per request (Workers
 * cannot share I/O across requests); Hyperdrive keeps the real connections pooled. The
 * clients are closed after the response via waitUntil (see cleanup in app.ts).
 */
const app = createApp((c) => {
  const env = c.env as Env;
  const exec = c.executionCtx;
  const domain = domainConfig({
    ROOT_DOMAIN: env.ROOT_DOMAIN,
    PORTAL_DOMAIN: env.PORTAL_DOMAIN || undefined,
  });
  const db = createDb(env.HYPERDRIVE.connectionString);
  const dbCached = createDb(env.HYPERDRIVE_CACHED.connectionString);
  const origin = new URL(c.req.url).origin;
  const queues = queuesFromEnv(env as unknown as Record<string, unknown>);
  const tx = transactional({
    mode: (env.MESSAGING_MODE as DeliveryMode) || 'log',
    msg91: env.MSG91_AUTH_KEY
      ? { authKey: env.MSG91_AUTH_KEY, otpTemplateId: env.MSG91_OTP_TEMPLATE_ID }
      : undefined,
    resend: env.RESEND_API_KEY ? { apiKey: env.RESEND_API_KEY, from: env.EMAIL_FROM } : undefined,
    sandboxAllow: (env.SANDBOX_RECIPIENTS || '').split(',').filter(Boolean),
  });
  const deps: Deps = {
    db,
    dbCached,
    kv: env.KV as unknown as Deps['kv'],
    files: r2Files(env.FILES),
    queues,
    limiter: {
      hit: (key, limit, windowSec) =>
        env.RATE_LIMITER.get(env.RATE_LIMITER.idFromName(key)).hit(limit, windowSec),
    },
    auth: createAuth({
      db,
      baseURL: origin,
      secret: env.BETTER_AUTH_SECRET,
      trustedOrigins: [origin, `https://app.${domain.root}`, `https://admin.${domain.root}`],
      turnstileSecret: env.TURNSTILE_SECRET || undefined,
      sendOtp: (phone, code) => tx.sendOtp(phone, code),
      sendPasswordReset: (email, url) =>
        tx.sendEmail(
          email,
          'Reset your EduGex password',
          `<p>Use this link to reset your password (valid 1 hour):</p><p><a href="${url}">${url}</a></p><p>EduGex by Gexart</p>`,
        ),
    }),
    domain,
    environment: env.ENVIRONMENT,
    enforceMfa: env.ENVIRONMENT === 'staging' || env.ENVIRONMENT === 'production',
    secrets: {
      turnstile: env.TURNSTILE_SECRET || undefined,
      filesSigning: env.FILES_SIGNING_KEY,
      fieldEncryption: env.FIELD_ENCRYPTION_KEY,
      razorpayWebhook: env.RAZORPAY_WEBHOOK_SECRET || undefined,
      razorpayKeyId: env.RAZORPAY_KEY_ID || undefined,
      razorpayKeySecret: env.RAZORPAY_KEY_SECRET || undefined,
    },
    now: () => new Date(),
    devSchoolSlug: env.DEV_SCHOOL_SLUG || undefined,
    publicConfig: { turnstileSiteKey: env.TURNSTILE_SITE_KEY || undefined },
    defer: (p) => exec.waitUntil(p),
    enqueue: (q, body) => queues.send(q, body),
    cleanup: async () => {
      await Promise.allSettled([db.close(), dbCached.close()]);
    },
  };
  return deps;
});

export default {
  fetch: app.fetch,
} satisfies ExportedHandler<Env>;
