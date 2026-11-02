import { domainConfig } from '@edugex/config';
import type { RoleKey } from '@edugex/core';
import { addMember, authDrizzle, provisionSchool, upsertUser, withPlatform } from '@edugex/db';
import { createTestDb, type TestDb } from '@edugex/db/testing';
import { hashPassword } from 'better-auth/crypto';
import { createApp } from '../src/app';
import { createAuth } from '../src/auth/auth';
import { memoryKV } from '../src/lib/cache';
import { memoryFiles } from '../src/lib/files';
import type { QueueName, QueuePort } from '../src/lib/queues';
import type { Deps } from '../src/types';

export interface Sent {
  q: QueueName;
  body: unknown;
}

export interface Harness {
  t: TestDb;
  app: ReturnType<typeof createApp>;
  sent: Sent[];
  otps: { to: string; code: string }[];
  kv: ReturnType<typeof memoryKV>;
  files: ReturnType<typeof memoryFiles>;
  now: { value: Date };
  deferred: Promise<unknown>[];
}

/** Toggle MFA enforcement per test. */
export const h_enforceMfa = { value: false };

export const PASSWORD = 'correct-horse-battery';

/** Real app + real Better Auth on PGlite, with in-memory KV/queues/files/rate limits. */
export async function createHarness(): Promise<Harness> {
  const t = await createTestDb();
  const sent: Sent[] = [];
  const otps: { to: string; code: string }[] = [];
  const kv = memoryKV();
  const files = memoryFiles();
  const now = { value: new Date('2026-07-15T04:30:00Z') };
  const deferred: Promise<unknown>[] = [];
  const queues: QueuePort = {
    send: async (q, body) => {
      sent.push({ q, body });
    },
    sendBatch: async (q, bodies) => {
      for (const body of bodies) sent.push({ q, body });
    },
  };
  const hits = new Map<string, number[]>();
  const app = createApp((c) => {
    const origin = new URL(c.req.url).origin;
    const deps: Deps = {
      db: t.handle,
      dbCached: t.handle,
      kv,
      files,
      queues,
      limiter: {
        hit: async (key, limit, windowSec) => {
          const list = (hits.get(key) ?? []).filter((x) => Date.now() - x < windowSec * 1000);
          if (list.length >= limit) return { ok: false, retryAfter: windowSec };
          list.push(Date.now());
          hits.set(key, list);
          return { ok: true, retryAfter: 0 };
        },
      },
      auth: createAuth({
        db: t.handle,
        baseURL: origin,
        secret: 'test-secret-test-secret-test-secret-123',
        trustedOrigins: [origin],
        sendOtp: async (to, code) => {
          otps.push({ to, code });
        },
        sendPasswordReset: async () => {},
      }),
      domain: domainConfig(),
      environment: 'test',
      enforceMfa: h_enforceMfa.value,
      secrets: {
        filesSigning: 'test-files-key',
        fieldEncryption: 'test-field-encryption-key-0123456789abcdef',
        razorpayWebhook: 'whsec_test',
        razorpayKeyId: 'rzp_test_x',
        razorpayKeySecret: 'rzp_secret',
      },
      now: () => now.value,
      devSchoolSlug: undefined,
      publicConfig: {},
      defer: (p) => {
        deferred.push(p);
      },
      enqueue: (q, body) => queues.send(q, body),
    };
    return deps;
  });
  return { t, app, sent, otps, kv, files, now, deferred };
}

export interface SeededSchool {
  schoolId: string;
  slug: string;
  branchId: string;
  academicYearId: string;
  fiscalYear: string;
  roleIds: Record<RoleKey, string>;
}

let passwordHash: string | null = null;
const getHash = async () => (passwordHash ??= await hashPassword(PASSWORD));

export async function seedSchool(
  h: Harness,
  slug: string,
  board: 'CBSE' | 'WBBSE' | 'ICSE' = 'CBSE',
): Promise<SeededSchool> {
  const r = await withPlatform(h.t.handle, { userId: 'test', reason: 'seed' }, (tx) =>
    provisionSchool(tx, { slug, name: `${slug} school`, board, today: h.now.value }),
  );
  return { ...r, slug };
}

/** Create a user with a password and the given roles in a school. Returns the email. */
export async function seedUser(
  h: Harness,
  s: SeededSchool,
  roles: RoleKey[],
  opts: {
    email?: string;
    phone?: string;
    staffId?: string;
    studentId?: string;
    guardianId?: string;
  } = {},
): Promise<{ email: string; userId: string; membershipId: string }> {
  const email = opts.email ?? `${roles[0]}.${s.slug}@test.edugex`;
  const userId = await upsertUser(authDrizzle(h.t.handle), {
    name: roles.join('+'),
    email,
    phone: opts.phone ?? null,
    passwordHash: await getHash(),
  });
  const membershipId = await withPlatform(h.t.handle, { userId: 'test', reason: 'seed' }, (tx) =>
    addMember(tx, {
      schoolId: s.schoolId,
      userId,
      displayName: `${roles[0]} of ${s.slug}`,
      roleIds: roles.map((r) => s.roleIds[r]),
      staffId: opts.staffId,
      studentId: opts.studentId,
      guardianId: opts.guardianId,
    }),
  );
  return { email, userId, membershipId };
}

/** A signed-in client bound to one school host. */
export async function login(h: Harness, s: SeededSchool, email: string) {
  const base = `https://${s.slug}.edugex.com`;
  const res = await h.app.request(`${base}/auth/sign-in/email`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: base },
    body: JSON.stringify({ email, password: PASSWORD }),
  });
  if (res.status !== 200) throw new Error(`login failed ${res.status}: ${await res.text()}`);
  const cookie = res.headers
    .getSetCookie()
    .map((c) => c.split(';')[0])
    .join('; ');
  const call = (path: string, init: RequestInit & { json?: unknown; host?: string } = {}) => {
    const b = init.host ? `https://${init.host}` : base;
    const headers = new Headers(init.headers);
    headers.set('cookie', cookie);
    headers.set('origin', b);
    if (init.json !== undefined) headers.set('content-type', 'application/json');
    return h.app.request(`${b}${path}`, {
      ...init,
      headers,
      body: init.json !== undefined ? JSON.stringify(init.json) : init.body,
    });
  };
  return {
    cookie,
    get: (p: string, host?: string) => call(p, { host }),
    post: (p: string, json?: unknown, host?: string) =>
      call(p, { method: 'POST', json: json ?? {}, host }),
    patch: (p: string, json: unknown) => call(p, { method: 'PATCH', json }),
    put: (p: string, json: unknown) => call(p, { method: 'PUT', json }),
    del: (p: string) => call(p, { method: 'DELETE' }),
    raw: call,
  };
}
export type Client = Awaited<ReturnType<typeof login>>;

/** Parse a JSON response body loosely (tests only). */
export const json = (r: Response | Promise<Response>): Promise<any> =>
  Promise.resolve(r).then((x) => x.json());
