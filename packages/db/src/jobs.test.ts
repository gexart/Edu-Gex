import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { newId } from './ids';
import { claimChunk, completeChunk, createJob, failChunk, resetFailedChunks } from './jobs';
import { job } from './schema';
import { withTenant } from './tenant';
import { asAdmin, createTestDb, type TestDb } from './testing';

let t: TestDb;
const S = newId();
beforeAll(async () => {
  t = await createTestDb();
  await asAdmin(t, (pg) =>
    pg.query(`insert into school (id, slug, name) values ($1, 'jobs', 'J')`, [S]),
  );
});
afterAll(async () => t.handle.close());
const tx = <T>(fn: Parameters<typeof withTenant<T>>[2]) =>
  withTenant(t.handle, { schoolId: S }, fn);

describe('job framework', () => {
  it('splits 50,000 items into 200 chunks of 250', async () => {
    const j = await tx((x) =>
      createJob(x, { kind: 'import.students', total: 50_000, chunkSize: 250 }),
    );
    expect(j.params).toMatchObject({ chunks: 200 });
  });

  it('is idempotent on re-delivery and finalises when all chunks finish', async () => {
    const j = await tx((x) => createJob(x, { kind: 'test', total: 5, chunkSize: 2 }));
    for (const idx of [0, 1, 2]) {
      expect(await tx((x) => claimChunk(x, j.id, idx))).toBe('run');
      await tx((x) => completeChunk(x, j.id, idx));
    }
    // Duplicate delivery of chunk 1 does nothing.
    expect(await tx((x) => claimChunk(x, j.id, 1))).toBe('skip');
    const done = (await tx((x) => x.select().from(job).where(eq(job.id, j.id))))[0]!;
    expect(done).toMatchObject({ status: 'succeeded', done: 5, failed: 0 });
  });

  it('marks partial on dead chunks and supports retrying failed chunks', async () => {
    const j = await tx((x) => createJob(x, { kind: 'test', total: 4, chunkSize: 2 }));
    await tx((x) => claimChunk(x, j.id, 0));
    await tx((x) => completeChunk(x, j.id, 0));
    await tx((x) => claimChunk(x, j.id, 1));
    await tx((x) => failChunk(x, j.id, 1, 'boom', true));
    let row = (await tx((x) => x.select().from(job).where(eq(job.id, j.id))))[0]!;
    expect(row.status).toBe('partial');
    expect(await tx((x) => resetFailedChunks(x, j.id))).toEqual([1]);
    await tx((x) => claimChunk(x, j.id, 1));
    await tx((x) => completeChunk(x, j.id, 1));
    row = (await tx((x) => x.select().from(job).where(eq(job.id, j.id))))[0]!;
    expect(row).toMatchObject({ status: 'succeeded', done: 4 });
  });
});
