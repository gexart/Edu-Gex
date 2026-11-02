import type { Permission, Scope } from '@edugex/core';
import { keyset, newId, page, withTenant, type TenantTx } from '@edugex/db';
import { and, eq, ilike, inArray, isNull, or, type SQL } from 'drizzle-orm';
import type { PgColumn, PgTable } from 'drizzle-orm/pg-core';
import { Hono, type Context } from 'hono';
import { z } from 'zod';
import { requirePerm, scopeFor, tenantCtx } from '../middleware/context';
import type { AppEnv } from '../types';
import { audit } from './audit';
import { badRequest, notFound } from './errors';

type AnyTable = PgTable & { id: PgColumn; schoolId: PgColumn; deletedAt?: PgColumn };

export interface ResourceConfig<T extends AnyTable> {
  /** Entity name used in audit logs and error messages. */
  entity: string;
  table: T;
  perms: {
    view: Permission;
    create?: Permission;
    update?: Permission;
    delete?: Permission;
    export?: Permission;
  };
  create?: z.ZodType<Record<string, unknown>>;
  update?: z.ZodType<Record<string, unknown>>;
  /** Columns searched with ILIKE by `?q=`. */
  search?: PgColumn[];
  /** Exact-match filters exposed as query params, e.g. { classId: table.classId }. */
  filters?: Record<string, PgColumn>;
  sort?: PgColumn;
  sortIsDate?: boolean;
  /** Narrow rows for non-school scopes (section/children/self). Return undefined to deny all. */
  scopeWhere?: (c: Context<AppEnv>, scope: Scope) => SQL | undefined | 'all';
  /** Called inside the write transaction (e.g. to validate references or invalidate caches). */
  beforeWrite?: (
    tx: TenantTx,
    c: Context<AppEnv>,
    values: Record<string, unknown>,
    existing?: Record<string, unknown>,
  ) => Promise<void>;
  afterWrite?: (c: Context<AppEnv>) => Promise<void>;
  csvColumns?: string[];
}

const listQuery = z.object({
  cursor: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(200).optional(),
  q: z.string().max(100).optional(),
  dir: z.enum(['asc', 'desc']).optional(),
});

/** Escape LIKE wildcards in user search input. */
const likeEscape = (s: string) => s.replace(/[\\%_]/g, (m) => `\\${m}`);

function csvCell(v: unknown): string {
  if (v === null || v === undefined) return '';
  const s =
    v instanceof Date ? v.toISOString() : typeof v === 'object' ? JSON.stringify(v) : String(v);
  // Neutralise spreadsheet formula injection.
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

/** Standard list / get / create / update / delete / export routes for a tenant table. */
export function resource<T extends AnyTable>(cfg: ResourceConfig<T>) {
  const r = new Hono<AppEnv>();
  const t = cfg.table;
  const sortCol = cfg.sort ?? t.id;

  const whereFor = (c: Context<AppEnv>, extra: (SQL | undefined)[] = []): SQL | undefined => {
    const scope = scopeFor(c, cfg.perms.view);
    const parts: (SQL | undefined)[] = [...extra];
    if (t.deletedAt) parts.push(isNull(t.deletedAt));
    if (scope !== 'school' && scope !== 'platform' && scope !== 'branch') {
      const w = cfg.scopeWhere?.(c, scope);
      if (w === undefined) parts.push(eq(t.id, '00000000-0000-0000-0000-000000000000'));
      else if (w !== 'all') parts.push(w);
    }
    return and(...parts);
  };

  const filtersFrom = (c: Context<AppEnv>): SQL[] => {
    const out: SQL[] = [];
    for (const [k, col] of Object.entries(cfg.filters ?? {})) {
      const v = c.req.query(k);
      if (v === undefined || v === '') continue;
      const vals = v.split(',').filter(Boolean).slice(0, 50);
      out.push(vals.length > 1 ? inArray(col, vals) : eq(col, vals[0]!));
    }
    return out;
  };

  r.get('/', requirePerm(cfg.perms.view), async (c) => {
    const qp = listQuery.safeParse(c.req.query());
    if (!qp.success) throw badRequest('Invalid query', z.treeifyError(qp.error));
    const { cursor, limit, q, dir } = qp.data;
    const k = keyset({ sort: sortCol, id: t.id, cursor, limit, dir, isDate: cfg.sortIsDate });
    const search =
      q && cfg.search?.length
        ? or(...cfg.search.map((col) => ilike(col, `%${likeEscape(q)}%`)))
        : undefined;
    const where = whereFor(c, [k.where, search, ...filtersFrom(c)]);
    const rows = await withTenant(
      c.get('deps').db,
      tenantCtx(c),
      async (tx) =>
        (await tx
          .select()
          .from(t as PgTable)
          .where(where)
          .orderBy(...k.orderBy)
          .limit(k.take)) as Record<string, unknown>[],
      { readOnly: true },
    );
    const sortKey = Object.entries(t).find(([, v]) => v === sortCol)?.[0] ?? 'id';
    return c.json(page(rows, k.limit, sortKey));
  });

  r.get('/export.csv', requirePerm(cfg.perms.export ?? cfg.perms.view), async (c) => {
    const where = whereFor(c, filtersFrom(c));
    // Bounded export inside the request; bigger exports go through the jobs worker.
    const rows = await withTenant(
      c.get('deps').db,
      tenantCtx(c),
      async (tx) =>
        (await tx
          .select()
          .from(t as PgTable)
          .where(where)
          .orderBy(sortCol, t.id)
          .limit(10_000)) as Record<string, unknown>[],
      { readOnly: true },
    );
    const cols = cfg.csvColumns ?? Object.keys(rows[0] ?? {}).filter((k) => k !== 'schoolId');
    const body = [
      cols.join(','),
      ...rows.map((row) => cols.map((k) => csvCell(row[k])).join(',')),
    ].join('\n');
    return c.body(body, 200, {
      'content-type': 'text/csv; charset=utf-8',
      'content-disposition': `attachment; filename="${cfg.entity}.csv"`,
    });
  });

  r.get('/:id', requirePerm(cfg.perms.view), async (c) => {
    const id = c.req.param('id');
    if (!z.uuid().safeParse(id).success) throw notFound(cfg.entity);
    const row = await withTenant(
      c.get('deps').db,
      tenantCtx(c),
      async (tx) =>
        (
          await tx
            .select()
            .from(t as PgTable)
            .where(whereFor(c, [eq(t.id, id)]))
            .limit(1)
        )[0],
      { readOnly: true },
    );
    if (!row) throw notFound(cfg.entity);
    return c.json(row);
  });

  if (cfg.create && cfg.perms.create) {
    const schemaCreate = cfg.create;
    r.post('/', requirePerm(cfg.perms.create), async (c) => {
      const parsed = schemaCreate.safeParse(await c.req.json().catch(() => null));
      if (!parsed.success) throw badRequest('Validation failed', z.treeifyError(parsed.error));
      const values = { ...parsed.data, id: newId(), schoolId: tenantCtx(c).schoolId };
      const row = await withTenant(c.get('deps').db, tenantCtx(c), async (tx) => {
        await cfg.beforeWrite?.(tx, c, values);
        const [inserted] = (await tx
          .insert(t)
          .values(values as never)
          .returning()) as Record<string, unknown>[];
        await audit(tx, c, {
          action: 'create',
          entity: cfg.entity,
          entityId: String(values.id),
          after: inserted,
        });
        return inserted;
      });
      await cfg.afterWrite?.(c);
      return c.json(row, 201);
    });
  }

  if (cfg.update && cfg.perms.update) {
    const schemaUpdate = cfg.update;
    r.patch('/:id', requirePerm(cfg.perms.update), async (c) => {
      const id = c.req.param('id');
      if (!z.uuid().safeParse(id).success) throw notFound(cfg.entity);
      const parsed = schemaUpdate.safeParse(await c.req.json().catch(() => null));
      if (!parsed.success) throw badRequest('Validation failed', z.treeifyError(parsed.error));
      const row = await withTenant(c.get('deps').db, tenantCtx(c), async (tx) => {
        const existing = (
          await tx
            .select()
            .from(t as PgTable)
            .where(whereFor(c, [eq(t.id, id)]))
            .for('update')
            .limit(1)
        )[0] as Record<string, unknown> | undefined;
        if (!existing) throw notFound(cfg.entity);
        await cfg.beforeWrite?.(tx, c, parsed.data, existing);
        const patch =
          'updatedAt' in t ? { ...parsed.data, updatedAt: c.get('deps').now() } : parsed.data;
        const [updated] = (await tx
          .update(t)
          .set(patch as never)
          .where(eq(t.id, id))
          .returning()) as Record<string, unknown>[];
        await audit(tx, c, {
          action: 'update',
          entity: cfg.entity,
          entityId: id,
          before: existing,
          after: updated,
        });
        return updated;
      });
      await cfg.afterWrite?.(c);
      return c.json(row);
    });
  }

  if (cfg.perms.delete) {
    r.delete('/:id', requirePerm(cfg.perms.delete), async (c) => {
      const id = c.req.param('id');
      if (!z.uuid().safeParse(id).success) throw notFound(cfg.entity);
      await withTenant(c.get('deps').db, tenantCtx(c), async (tx) => {
        const existing = (
          await tx
            .select()
            .from(t as PgTable)
            .where(whereFor(c, [eq(t.id, id)]))
            .limit(1)
        )[0];
        if (!existing) throw notFound(cfg.entity);
        if (t.deletedAt)
          await tx
            .update(t)
            .set({ deletedAt: c.get('deps').now() } as never)
            .where(eq(t.id, id));
        else await tx.delete(t).where(eq(t.id, id));
        await audit(tx, c, {
          action: t.deletedAt ? 'soft_delete' : 'delete',
          entity: cfg.entity,
          entityId: id,
          before: existing,
        });
      });
      await cfg.afterWrite?.(c);
      return c.body(null, 204);
    });
  }

  return r;
}
