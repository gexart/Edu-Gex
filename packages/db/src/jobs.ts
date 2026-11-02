import { and, eq, sql } from 'drizzle-orm';
import { newId } from './ids';
import { job, jobChunk } from './schema';
import type { TenantTx } from './tenant';

export interface NewJob {
  kind: string;
  total: number;
  chunkSize: number;
  params?: Record<string, unknown>;
  createdBy?: string | null;
}

/** Create a job and its chunk rows in the caller's transaction. Enqueue after commit. */
export async function createJob(tx: TenantTx, j: NewJob) {
  const id = newId();
  const chunks = Math.max(1, Math.ceil(j.total / j.chunkSize));
  const [row] = await tx
    .insert(job)
    .values({
      id,
      schoolId: tx.ctx.schoolId,
      kind: j.kind,
      total: j.total,
      params: { ...(j.params ?? {}), chunkSize: j.chunkSize, chunks },
      createdBy: j.createdBy ?? null,
      status: j.total === 0 ? 'succeeded' : 'queued',
    })
    .returning();
  const rows = Array.from({ length: chunks }, (_, idx) => ({
    jobId: id,
    schoolId: tx.ctx.schoolId,
    idx,
    items: Math.min(j.chunkSize, j.total - idx * j.chunkSize),
  }));
  for (let i = 0; i < rows.length; i += 1000)
    await tx.insert(jobChunk).values(rows.slice(i, i + 1000));
  return row!;
}

export type ChunkOutcome = 'run' | 'skip';

/**
 * Claim a chunk for processing. Returns 'skip' if it is already done (idempotent re-delivery).
 * Uses FOR UPDATE so concurrent duplicate deliveries serialise on the chunk row.
 */
export async function claimChunk(tx: TenantTx, jobId: string, idx: number): Promise<ChunkOutcome> {
  const row = (
    await tx
      .select()
      .from(jobChunk)
      .where(and(eq(jobChunk.jobId, jobId), eq(jobChunk.idx, idx)))
      .for('update')
      .limit(1)
  )[0];
  if (!row) throw new Error(`chunk ${jobId}:${idx} not found`);
  if (row.status === 'done') return 'skip';
  await tx
    .update(jobChunk)
    .set({ status: 'running', attempts: row.attempts + 1, updatedAt: new Date() })
    .where(and(eq(jobChunk.jobId, jobId), eq(jobChunk.idx, idx)));
  await tx
    .update(job)
    .set({ status: 'running' })
    .where(and(eq(job.id, jobId), eq(job.status, 'queued')));
  return 'run';
}

/** Mark a chunk done and roll its counts into the job, in the same txn as the chunk's work. */
export async function completeChunk(tx: TenantTx, jobId: string, idx: number, failedItems = 0) {
  const [ch] = await tx
    .update(jobChunk)
    .set({ status: 'done', error: null, updatedAt: new Date() })
    .where(and(eq(jobChunk.jobId, jobId), eq(jobChunk.idx, idx)))
    .returning();
  await tx
    .update(job)
    .set({
      done: sql`${job.done} + ${ch!.items - failedItems}`,
      failed: sql`${job.failed} + ${failedItems}`,
    })
    .where(eq(job.id, jobId));
  await finalizeIfComplete(tx, jobId);
}

/** Record a failure (separate txn from the rolled-back work). `dead` = exhausted retries. */
export async function failChunk(
  tx: TenantTx,
  jobId: string,
  idx: number,
  error: string,
  dead: boolean,
) {
  await tx
    .update(jobChunk)
    .set({ status: dead ? 'dead' : 'failed', error: error.slice(0, 2000), updatedAt: new Date() })
    .where(and(eq(jobChunk.jobId, jobId), eq(jobChunk.idx, idx)));
  if (dead) await finalizeIfComplete(tx, jobId);
}

export async function finalizeIfComplete(tx: TenantTx, jobId: string) {
  const counts = await tx
    .select({ status: jobChunk.status, n: sql<number>`count(*)::int` })
    .from(jobChunk)
    .where(eq(jobChunk.jobId, jobId))
    .groupBy(jobChunk.status);
  const by = Object.fromEntries(counts.map((r) => [r.status, r.n]));
  const pending = (by.queued ?? 0) + (by.running ?? 0) + (by.failed ?? 0);
  if (pending > 0) return;
  const status = (by.dead ?? 0) > 0 ? ((by.done ?? 0) > 0 ? 'partial' : 'failed') : 'succeeded';
  await tx.update(job).set({ status, finishedAt: new Date() }).where(eq(job.id, jobId));
}

/** Reset dead/failed chunks to queued for a manual retry; returns their indexes. */
export async function resetFailedChunks(tx: TenantTx, jobId: string): Promise<number[]> {
  const rows = await tx
    .update(jobChunk)
    .set({ status: 'queued', error: null, updatedAt: new Date() })
    .where(and(eq(jobChunk.jobId, jobId), sql`${jobChunk.status} in ('failed', 'dead')`))
    .returning({ idx: jobChunk.idx });
  if (rows.length)
    await tx.update(job).set({ status: 'running', finishedAt: null }).where(eq(job.id, jobId));
  return rows.map((r) => r.idx);
}
