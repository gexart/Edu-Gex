import type { QueueName } from '@edugex/core';
import { provisionSchool, withPlatform } from '@edugex/db';
import { createTestDb, type TestDb } from '@edugex/db/testing';
import type { FileStore, JobDeps, QueueMessage } from '../src/runtime';

export interface JobHarness {
  t: TestDb;
  deps: JobDeps;
  sent: { q: QueueName; body: unknown; delaySeconds?: number }[];
  published: { room: string; msg: unknown }[];
  files: Map<string, Uint8Array | string>;
  logs: { level: string; msg: string; extra?: Record<string, unknown> }[];
}

export async function createJobHarness(): Promise<JobHarness> {
  const t = await createTestDb();
  const sent: JobHarness['sent'] = [];
  const published: JobHarness['published'] = [];
  const files = new Map<string, Uint8Array | string>();
  const logs: JobHarness['logs'] = [];
  const store: FileStore = {
    put: async (key, body) => {
      files.set(
        key,
        typeof body === 'string'
          ? body
          : body instanceof Uint8Array
            ? body
            : new Uint8Array(await new Response(body).arrayBuffer()),
      );
    },
    get: async (key) => {
      const v = files.get(key);
      if (v === undefined) return null;
      return {
        text: async () => (typeof v === 'string' ? v : new TextDecoder().decode(v)),
        arrayBuffer: async () =>
          (typeof v === 'string'
            ? new TextEncoder().encode(v).buffer
            : v.slice().buffer) as ArrayBuffer,
      };
    },
  };
  const deps: JobDeps = {
    db: t.handle,
    files: store,
    send: async (q, bodies, opts) => {
      for (const body of bodies) sent.push({ q, body, delaySeconds: opts?.delaySeconds });
    },
    publish: async (room, msg) => {
      published.push({ room, msg });
    },
    now: () => new Date('2026-07-15T04:30:00Z'),
    log: (level, msg, extra) => logs.push({ level, msg, extra }),
    environment: 'test',
  };
  return { t, deps, sent, published, files, logs };
}

export async function seedSchool(h: JobHarness, slug = 'jobs-school') {
  return withPlatform(h.t.handle, { userId: 'test', reason: 'seed' }, (tx) =>
    provisionSchool(tx, { slug, name: slug, today: new Date('2026-07-15') }),
  );
}

/** A fake queue message that records ack/retry. */
export function message(body: unknown, attempts = 1) {
  const m = {
    id: crypto.randomUUID(),
    body,
    attempts,
    acked: false,
    retried: null as null | { delaySeconds?: number },
    ack() {
      m.acked = true;
    },
    retry(o?: { delaySeconds?: number }) {
      m.retried = o ?? {};
    },
  };
  return m satisfies QueueMessage;
}
