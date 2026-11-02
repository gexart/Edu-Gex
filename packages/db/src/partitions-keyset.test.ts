import { and } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { newId } from './ids';
import { decodeCursor, encodeCursor, keyset, page } from './keyset';
import { holiday } from './schema';
import { withTenant } from './tenant';
import { asAdmin, createTestDb, type TestDb } from './testing';

let t: TestDb;
const S = newId();
beforeAll(async () => {
  t = await createTestDb();
  await asAdmin(t, async (pg) => {
    await pg.query(`insert into school (id, slug, name) values ($1, 'p-school', 'P')`, [S]);
  });
});
afterAll(async () => t.handle.close());

describe('partition helpers', () => {
  it('creates monthly partitions idempotently and routes rows to them', async () => {
    await asAdmin(t, async (pg) => {
      const first = await pg.query<{ n: number }>(
        `select ensure_monthly_partitions('audit_log', date '2026-04-01', 3) as n`,
      );
      expect(first.rows[0]!.n).toBe(3);
      const again = await pg.query<{ n: number }>(
        `select ensure_monthly_partitions('audit_log', date '2026-04-01', 3) as n`,
      );
      expect(again.rows[0]!.n).toBe(0);
      await pg.query(
        `insert into audit_log (id, school_id, at, action, entity) values ($1, $2, '2026-05-15T10:00:00Z', 'x', 'y')`,
        [newId(), S],
      );
      const where = await pg.query<{ t: string }>(
        `select tableoid::regclass::text as t from audit_log where at = '2026-05-15T10:00:00Z'`,
      );
      expect(where.rows[0]!.t).toBe('audit_log_y2026m05');
    });
  });
});

describe('keyset pagination', () => {
  it('round-trips cursors including unicode', () => {
    const c = encodeCursor('দুর্গা পূজা', 'abc');
    expect(decodeCursor(c)).toEqual(['দুর্গা পূজা', 'abc']);
    expect(decodeCursor('garbage!!')).toBeNull();
  });

  it('walks every row exactly once with ties on the sort key', async () => {
    const rows = Array.from({ length: 23 }, (_, i) => ({
      id: newId(),
      schoolId: S,
      onDate: `2026-06-${String((i % 5) + 1).padStart(2, '0')}`,
      name: `H${i}`,
    }));
    await withTenant(t.handle, { schoolId: S }, (tx) => tx.insert(holiday).values(rows));

    const seen: string[] = [];
    let cursor: string | null = null;
    for (let guard = 0; guard < 10; guard++) {
      const k = keyset({ sort: holiday.onDate, id: holiday.id, cursor, limit: 5 });
      const got = await withTenant(t.handle, { schoolId: S }, (tx) =>
        tx
          .select()
          .from(holiday)
          .where(and(k.where))
          .orderBy(...k.orderBy)
          .limit(k.take),
      );
      const p = page(got, k.limit, 'onDate');
      seen.push(...p.items.map((r) => r.id));
      cursor = p.nextCursor;
      if (!cursor) break;
    }
    expect(seen).toHaveLength(23);
    expect(new Set(seen).size).toBe(23);
  });
});
