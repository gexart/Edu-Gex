import { keyset, page, resetFailedChunks, schema, withTenant } from '@edugex/db';
import { and, eq, inArray } from 'drizzle-orm';
import { Hono } from 'hono';
import { z } from 'zod';
import { audit } from '../lib/audit';
import { notFound } from '../lib/errors';
import { requireMember, requirePerm, tenantCtx } from '../middleware/context';
import { redispatchChunks } from '../services/dispatch';
import type { AppEnv } from '../types';

export const jobRoutes = new Hono<AppEnv>();
jobRoutes.use('*', requireMember);

jobRoutes.get('/', requirePerm('jobs.view', 'school'), async (c) => {
  const p = z
    .object({ cursor: z.string().optional(), kind: z.string().optional() })
    .parse(c.req.query());
  const k = keyset({
    sort: schema.job.createdAt,
    id: schema.job.id,
    dir: 'desc',
    cursor: p.cursor,
    isDate: true,
  });
  const rows = await withTenant(
    c.get('deps').db,
    tenantCtx(c),
    (tx) =>
      tx
        .select()
        .from(schema.job)
        .where(and(k.where, p.kind ? eq(schema.job.kind, p.kind) : undefined))
        .orderBy(...k.orderBy)
        .limit(k.take),
    { readOnly: true },
  );
  return c.json(page(rows, k.limit, 'createdAt'));
});

/** Job detail with progress and failed chunks (for the progress UI and DLQ view). */
jobRoutes.get('/:id', requirePerm('jobs.view', 'school'), async (c) => {
  const id = z.uuid().parse(c.req.param('id'));
  const out = await withTenant(
    c.get('deps').db,
    tenantCtx(c),
    async (tx) => {
      const j = (await tx.select().from(schema.job).where(eq(schema.job.id, id)).limit(1))[0];
      if (!j) return null;
      const failed = await tx
        .select()
        .from(schema.jobChunk)
        .where(
          and(eq(schema.jobChunk.jobId, id), inArray(schema.jobChunk.status, ['failed', 'dead'])),
        )
        .limit(200);
      return { ...j, failedChunks: failed };
    },
    { readOnly: true },
  );
  if (!out) throw notFound('Job');
  return c.json(out);
});

jobRoutes.post('/:id/retry', requirePerm('jobs.retry', 'school'), async (c) => {
  const id = z.uuid().parse(c.req.param('id'));
  const { job, idxs } = await withTenant(c.get('deps').db, tenantCtx(c), async (tx) => {
    const j = (await tx.select().from(schema.job).where(eq(schema.job.id, id)).limit(1))[0];
    if (!j) throw notFound('Job');
    const reset = await resetFailedChunks(tx, id);
    await audit(tx, c, { action: 'retry', entity: 'job', entityId: id, after: { chunks: reset } });
    return { job: j, idxs: reset };
  });
  await redispatchChunks(c, job, idxs);
  return c.json({ retried: idxs.length });
});
