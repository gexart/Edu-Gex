import { chunkRanges, envelope } from '@edugex/core';
import type { schema } from '@edugex/db';
import type { Context } from 'hono';
import type { AppEnv } from '../types';

type Job = typeof schema.job.$inferSelect;

/**
 * Chunk dispatchers per job kind. Each knows how to rebuild the queue message for a chunk
 * from the job's params, so failed chunks can be re-sent with identical idempotency keys.
 */
type Dispatcher = (c: Context<AppEnv>, job: Job, idxs: number[]) => Promise<void>;
const dispatchers = new Map<string, Dispatcher>();

export function registerDispatcher(kind: string, d: Dispatcher) {
  dispatchers.set(kind, d);
}

export async function redispatchChunks(c: Context<AppEnv>, job: Job, idxs: number[]) {
  if (!idxs.length) return;
  const d = dispatchers.get(job.kind);
  if (!d) throw new Error(`No dispatcher for job kind ${job.kind}`);
  await d(c, job, idxs);
}

/** Standard range-based dispatcher for jobs whose input is staged in R2 (CSV imports). */
export function rangeDispatcher(kind: 'students' | 'staff' | 'marks' | 'fees_opening'): Dispatcher {
  return async (c, job, idxs) => {
    const p = job.params as { chunkSize: number; stagingKey: string };
    const ranges = chunkRanges(job.total, p.chunkSize);
    const msgs = idxs.map((i) => {
      const r = ranges[i]!;
      return envelope(
        'import.chunk',
        job.schoolId,
        { jobId: job.id, kind, stagingKey: p.stagingKey, from: r.from, to: r.to },
        {
          idempotencyKey: `${job.id}:${i}`,
          requestedBy: c.get('member')?.membershipId ?? null,
          traceId: c.get('requestId'),
          jobId: job.id,
          chunk: { index: i, total: ranges.length },
        },
      );
    });
    await c.get('deps').queues.sendBatch('import', msgs);
  };
}
