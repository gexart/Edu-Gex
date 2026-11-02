import { schema, withTenant } from '@edugex/db';
import { createTestDb } from '@edugex/db/testing';
import { sql } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { prng, seedDemo } from './seed';

describe('demo seed', () => {
  it('is deterministic', () => {
    const a = prng(1);
    const b = prng(1);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });

  it('seeds 2,000 students with sections, guardians, staff and all 20 role accounts', async () => {
    const t = await createTestDb();
    const started = Date.now();
    const r = await seedDemo(t.handle, {
      students: 2000,
      today: new Date('2026-07-15'),
      password: 'test-password-123',
    });
    const ms = Date.now() - started;
    expect(r.counts.students).toBe(2000);
    expect(r.accounts).toHaveLength(20);
    const counts = await withTenant(t.handle, { schoolId: r.schoolId }, async (tx) => ({
      students: (await tx.select({ n: sql<number>`count(*)::int` }).from(schema.student))[0]!.n,
      enrolments: (await tx.select({ n: sql<number>`count(*)::int` }).from(schema.enrolment))[0]!.n,
      members: (await tx.select({ n: sql<number>`count(*)::int` }).from(schema.membership))[0]!.n,
      overfull: (await tx.execute(
        sql`select count(*)::int as n from (select section_id from enrolment group by section_id having count(*) > 40) x`,
      )) as unknown as { rows: { n: number }[] },
    }));
    expect(counts.students).toBe(2000);
    expect(counts.enrolments).toBe(2000);
    expect(counts.members).toBe(19); // super admin is platform-level, not a school member
    expect(counts.overfull.rows[0]!.n).toBe(0);
    console.log(`seeded 2,000 students in ${ms} ms on PGlite`);
    await t.handle.close();
  });
});
