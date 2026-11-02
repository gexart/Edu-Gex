import { keyset, page, schema, withTenant } from '@edugex/db';
import { and, eq, gte, lte } from 'drizzle-orm';
import { Hono } from 'hono';
import { z } from 'zod';
import { requireMember, requirePerm, tenantCtx } from '../middleware/context';
import type { AppEnv } from '../types';

export const auditRoutes = new Hono<AppEnv>();
auditRoutes.use('*', requireMember);

const q = z.object({
  cursor: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(200).optional(),
  entity: z.string().max(50).optional(),
  entityId: z.string().max(100).optional(),
  actor: z.uuid().optional(),
  action: z.string().max(50).optional(),
  from: z.iso.datetime().optional(),
  to: z.iso.datetime().optional(),
});

/** Read-only audit viewer (newest first). The table itself is append-only (DB trigger). */
auditRoutes.get('/', requirePerm('audit.view', 'school'), async (c) => {
  const p = q.parse(c.req.query());
  const a = schema.auditLog;
  const k = keyset({
    sort: a.at,
    id: a.id,
    dir: 'desc',
    cursor: p.cursor,
    limit: p.limit,
    isDate: true,
  });
  const rows = await withTenant(
    c.get('deps').db,
    tenantCtx(c),
    (tx) =>
      tx
        .select()
        .from(a)
        .where(
          and(
            k.where,
            p.entity ? eq(a.entity, p.entity) : undefined,
            p.entityId ? eq(a.entityId, p.entityId) : undefined,
            p.actor ? eq(a.actorMembershipId, p.actor) : undefined,
            p.action ? eq(a.action, p.action) : undefined,
            p.from ? gte(a.at, new Date(p.from)) : undefined,
            p.to ? lte(a.at, new Date(p.to)) : undefined,
          ),
        )
        .orderBy(...k.orderBy)
        .limit(k.take),
    { readOnly: true },
  );
  return c.json(page(rows, k.limit, 'at'));
});
