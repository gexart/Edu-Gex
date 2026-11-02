import { envelope } from '@edugex/core';
import { createJob, emit, relayOutbox, schema, withTenant } from '@edugex/db';
import { asAdmin } from '@edugex/db/testing';
import { eq, sql } from 'drizzle-orm';
import { beforeAll, describe, expect, it } from 'vitest';
import {
  processBatch,
  processDeadLetters,
  registerHandler,
  withChunk,
  PermanentError,
} from '../src/runtime';
import { createJobHarness, message, seedSchool, type JobHarness } from './harness';

let h: JobHarness;
let schoolId: string;
const work: string[] = [];

beforeAll(async () => {
  h = await createJobHarness();
  ({ schoolId } = await seedSchool(h));
  // A test handler: records each chunk it processes, inserting a holiday row per item.
  registerHandler('import.chunk', async (deps, env) => {
    await withChunk(deps, env, async (tx) => {
      const b = env.body as { from: number; to: number; stagingKey: string };
      if (b.stagingKey === 'poison') throw new PermanentError('bad file');
      if (b.stagingKey === 'flaky') throw new Error('transient');
      for (let i = b.from; i < b.to; i++) {
        await tx
          .insert(schema.holiday)
          .values({
            id: crypto.randomUUID(),
            schoolId: env.schoolId,
            onDate: '2026-08-15',
            name: `item-${i}`,
          });
        work.push(`${env.chunk?.index}:${i}`);
      }
    });
  });
});

const mk = (
  jobId: string,
  idx: number,
  total: number,
  from: number,
  to: number,
  stagingKey = 'ok',
) =>
  envelope(
    'import.chunk',
    schoolId,
    { jobId, kind: 'students', stagingKey, from, to },
    { idempotencyKey: `${jobId}:${idx}`, jobId, chunk: { index: idx, total } },
  );

const jobRow = (id: string) =>
  withTenant(
    h.t.handle,
    { schoolId },
    async (tx) => (await tx.select().from(schema.job).where(eq(schema.job.id, id)))[0]!,
  );

describe('queue consumer runtime', () => {
  it('processes chunks once even when a message is redelivered', async () => {
    const job = await withTenant(h.t.handle, { schoolId }, (tx) =>
      createJob(tx, { kind: 'import.students', total: 6, chunkSize: 3 }),
    );
    const m0 = message(mk(job.id, 0, 2, 0, 3));
    const m1 = message(mk(job.id, 1, 2, 3, 6));
    await processBatch(h.deps, [m0, m1], 5);
    const dup = message(mk(job.id, 1, 2, 3, 6), 2);
    await processBatch(h.deps, [dup], 5);
    expect([m0.acked, m1.acked, dup.acked]).toEqual([true, true, true]);
    expect(work.filter((w) => w.startsWith('1:'))).toHaveLength(3); // not 6
    expect(await jobRow(job.id)).toMatchObject({ status: 'succeeded', done: 6 });
    expect(h.published.some((p) => p.room === `job:${job.id}`)).toBe(true);
  });

  it('retries transient failures with backoff and rolls back partial work', async () => {
    const job = await withTenant(h.t.handle, { schoolId }, (tx) =>
      createJob(tx, { kind: 'import.students', total: 2, chunkSize: 2 }),
    );
    const m = message(mk(job.id, 0, 1, 0, 2, 'flaky'));
    await processBatch(h.deps, [m], 5);
    expect(m.acked).toBe(false);
    expect(m.retried?.delaySeconds).toBeGreaterThan(0);
    const chunk = await withTenant(
      h.t.handle,
      { schoolId },
      async (tx) =>
        (await tx.select().from(schema.jobChunk).where(eq(schema.jobChunk.jobId, job.id)))[0]!,
    );
    expect(chunk).toMatchObject({ status: 'failed', error: 'transient' });
  });

  it('acks permanent failures immediately and marks the chunk dead (job becomes failed)', async () => {
    const job = await withTenant(h.t.handle, { schoolId }, (tx) =>
      createJob(tx, { kind: 'import.students', total: 1, chunkSize: 1 }),
    );
    const m = message(mk(job.id, 0, 1, 0, 1, 'poison'));
    await processBatch(h.deps, [m], 5);
    expect(m.acked).toBe(true);
    expect((await jobRow(job.id)).status).toBe('failed');
  });

  it('rejects malformed envelopes without retrying', async () => {
    const m = message({ hello: 'world' });
    await processBatch(h.deps, [m], 5);
    expect(m.acked).toBe(true);
    expect(h.logs.at(-1)).toMatchObject({ level: 'error' });
  });

  it('dead-lettered chunks mark the job partial', async () => {
    const job = await withTenant(h.t.handle, { schoolId }, (tx) =>
      createJob(tx, { kind: 'import.students', total: 4, chunkSize: 2 }),
    );
    await processBatch(h.deps, [message(mk(job.id, 0, 2, 0, 2))], 5);
    const dl = message(mk(job.id, 1, 2, 2, 4, 'flaky'), 6);
    await processDeadLetters(h.deps, [dl]);
    expect(dl.acked).toBe(true);
    expect((await jobRow(job.id)).status).toBe('partial');
  });
});

describe('transactional outbox', () => {
  it('emits inside the business txn, relays once, and skips rolled-back events', async () => {
    await withTenant(h.t.handle, { schoolId }, (tx) =>
      emit(tx, 'readmodel', { v: 1, type: 'readmodel.update', ok: true }),
    );
    await withTenant(h.t.handle, { schoolId }, async (tx) => {
      await emit(tx, 'readmodel', { v: 1, type: 'readmodel.update', ok: false });
      throw new Error('rollback');
    }).catch(() => undefined);
    const sent: unknown[] = [];
    expect(await relayOutbox(h.t.handle, async (_q, bodies) => void sent.push(...bodies))).toBe(1);
    expect(await relayOutbox(h.t.handle, async (_q, bodies) => void sent.push(...bodies))).toBe(0);
    expect(sent).toHaveLength(1);
    expect((sent[0] as { ok: boolean }).ok).toBe(true);
  });
});

describe('partition maintenance', () => {
  it('platform role can create partitions only for registered tables', async () => {
    const { withPlatform } = await import('@edugex/db');
    const n = await withPlatform(h.t.handle, { userId: 'cron', reason: 'test' }, async (tx) => {
      const r = await tx.execute(
        sql`select ensure_partitions_ahead('audit_log', '2027-01-10'::date, 2) as n`,
      );
      return (r as unknown as { rows: { n: number }[] }).rows[0]!.n;
    });
    expect(n).toBe(3);
    await expect(
      withPlatform(h.t.handle, { userId: 'cron', reason: 'test' }, (tx) =>
        tx.execute(sql`select ensure_partitions_ahead('school', '2027-01-10'::date, 2)`),
      ),
    ).rejects.toThrow();
    const parts = await asAdmin(
      h.t,
      async (pg) =>
        (
          await pg.query<{ c: number }>(
            `select count(*)::int c from pg_inherits where inhparent = 'audit_log'::regclass`,
          )
        ).rows[0]!.c,
    );
    expect(parts).toBeGreaterThanOrEqual(4);
  });
});
