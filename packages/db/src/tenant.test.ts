import { eq, sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { RAW } from './handle';
import { newId } from './ids';
import { branch, school, auditLog } from './schema';
import { withPlatform, withTenant } from './tenant';
import { asAdmin, createTestDb, rejectsWithDb, type TestDb } from './testing';

let t: TestDb;
const A = newId();
const B = newId();

beforeAll(async () => {
  t = await createTestDb();
  await asAdmin(t, async (pg) => {
    await pg.query(
      `insert into school (id, slug, name) values ($1, 'school-a', 'A'), ($2, 'school-b', 'B')`,
      [A, B],
    );
    await pg.query(
      `insert into branch (id, school_id, code, name) values ($1, $2, 'MAIN', 'A main'), ($3, $4, 'MAIN', 'B main')`,
      [newId(), A, newId(), B],
    );
  });
});
afterAll(async () => t.handle.close());

/** The raw session state, read on the same (shared, "pooled") connection. */
async function sessionState() {
  const r = await t.pg.query<{ s: string | null; u: string }>(
    `select current_setting('app.school_id', true) as s, current_user as u`,
  );
  return r.rows[0]!;
}

describe('tenant isolation (RLS + transaction-local context)', () => {
  it('refuses tenant queries outside withTenant (login role has no privileges)', async () => {
    await rejectsWithDb(t.handle[RAW].select().from(school), /permission denied/);
    await expect(t.pg.query('select * from branch')).rejects.toThrow(/permission denied/);
  });

  it('school A sees only its own rows', async () => {
    const rows = await withTenant(t.handle, { schoolId: A }, (tx) => tx.select().from(branch));
    expect(rows.map((r) => r.schoolId)).toEqual([A]);
    const schools = await withTenant(t.handle, { schoolId: A }, (tx) => tx.select().from(school));
    expect(schools.map((s) => s.id)).toEqual([A]);
  });

  it('school A cannot read B by id, even when it asks explicitly', async () => {
    const rows = await withTenant(t.handle, { schoolId: A }, (tx) =>
      tx.select().from(branch).where(eq(branch.schoolId, B)),
    );
    expect(rows).toEqual([]);
  });

  it('school A cannot write rows into school B', async () => {
    await rejectsWithDb(
      withTenant(t.handle, { schoolId: A }, (tx) =>
        tx.insert(branch).values({ id: newId(), schoolId: B, code: 'X', name: 'evil' }),
      ),
      /row-level security/,
    );
  });

  it('school A cannot update or delete school B rows (0 rows affected)', async () => {
    await withTenant(t.handle, { schoolId: A }, async (tx) => {
      await tx.update(branch).set({ name: 'hacked' }).where(eq(branch.schoolId, B));
      await tx.delete(branch).where(eq(branch.schoolId, B));
    });
    const bRows = await withTenant(t.handle, { schoolId: B }, (tx) => tx.select().from(branch));
    expect(bRows).toHaveLength(1);
    expect(bRows[0]!.name).toBe('B main');
  });
});

describe('pooled-connection leak (Amendment 1)', () => {
  it('context and role are gone once the transaction commits', async () => {
    await withTenant(t.handle, { schoolId: A }, async (tx) => {
      const inside = await tx.execute<{ s: string; u: string }>(
        sql`select current_setting('app.school_id', true) as s, current_user as u`,
      );
      const row = (inside as unknown as { rows: { s: string; u: string }[] }).rows[0]!;
      expect(row).toEqual({ s: A, u: 'edugex_app' });
    });
    const after = await sessionState();
    expect(after.s ?? '').toBe('');
    expect(after.u).toBe('edugex_api');
  });

  it('context is gone after a rolled-back transaction too', async () => {
    await expect(
      withTenant(t.handle, { schoolId: A }, async () => {
        throw new Error('boom');
      }),
    ).rejects.toThrow('boom');
    const after = await sessionState();
    expect(after.s ?? '').toBe('');
    expect(after.u).toBe('edugex_api');
  });

  it('the next request on the same connection sees only its own tenant', async () => {
    await withTenant(t.handle, { schoolId: A }, (tx) => tx.select().from(branch));
    const bRows = await withTenant(t.handle, { schoolId: B }, (tx) => tx.select().from(branch));
    expect(bRows.every((r) => r.schoolId === B)).toBe(true);
    expect(bRows.length).toBeGreaterThan(0);
  });

  it('interleaved tenants on one connection never mix (100 alternating requests)', async () => {
    for (let i = 0; i < 100; i++) {
      const id = i % 2 === 0 ? A : B;
      const rows = await withTenant(t.handle, { schoolId: id }, (tx) => tx.select().from(branch));
      expect(rows.every((r) => r.schoolId === id)).toBe(true);
    }
  });

  it('rejects a malformed school id before touching the database', async () => {
    await expect(withTenant(t.handle, { schoolId: "x' or 1=1 --" }, async () => 1)).rejects.toThrow(
      /invalid schoolId/,
    );
  });
});

describe('platform role and audit log', () => {
  it('platform sees all tenants, and the role is dropped afterwards', async () => {
    const rows = await withPlatform(t.handle, { userId: 'u1', reason: 'test' }, (tx) =>
      tx.select().from(school),
    );
    expect(rows.map((r) => r.id).sort()).toEqual([A, B].sort());
    expect((await sessionState()).u).toBe('edugex_api');
  });

  it('audit log is append-only', async () => {
    const id = newId();
    await withTenant(t.handle, { schoolId: A }, (tx) =>
      tx.insert(auditLog).values({ id, schoolId: A, action: 'create', entity: 'branch' }),
    );
    await expect(
      withTenant(t.handle, { schoolId: A }, (tx) =>
        tx.update(auditLog).set({ action: 'tampered' }).where(eq(auditLog.id, id)),
      ),
    ).rejects.toThrow();
    await expect(
      withTenant(t.handle, { schoolId: A }, (tx) => tx.delete(auditLog).where(eq(auditLog.id, id))),
    ).rejects.toThrow();
    const seenByB = await withTenant(t.handle, { schoolId: B }, (tx) => tx.select().from(auditLog));
    expect(seenByB).toEqual([]);
  });
});
