import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { provisionSchool } from './provision';
import { allocateNumber, fiscalYearOf } from './series';
import { withPlatform, withTenant } from './tenant';
import { createTestDb, type TestDb } from './testing';

let t: TestDb;
let s: Awaited<ReturnType<typeof provisionSchool>>;
beforeAll(async () => {
  t = await createTestDb();
  s = await withPlatform(t.handle, { userId: 't', reason: 't' }, (tx) =>
    provisionSchool(tx, { slug: 'series', name: 'S', today: new Date('2026-07-15') }),
  );
});
afterAll(async () => t.handle.close());

describe('gapless number series', () => {
  it('allocates sequential formatted numbers', async () => {
    const key = { branchId: s.branchId, series: 'receipt', fiscalYear: s.fiscalYear };
    const a = await withTenant(t.handle, { schoolId: s.schoolId }, (tx) => allocateNumber(tx, key));
    const b = await withTenant(t.handle, { schoolId: s.schoolId }, (tx) => allocateNumber(tx, key));
    expect(a.formatted).toBe('RCT/2026-27/00001');
    expect(b.value).toBe(a.value + 1);
  });

  it('a rolled-back allocation leaves no gap', async () => {
    const key = { branchId: s.branchId, series: 'receipt', fiscalYear: s.fiscalYear };
    const before = await withTenant(t.handle, { schoolId: s.schoolId }, (tx) =>
      allocateNumber(tx, key),
    );
    await withTenant(t.handle, { schoolId: s.schoolId }, async (tx) => {
      await allocateNumber(tx, key);
      throw new Error('payment failed');
    }).catch(() => undefined);
    const after = await withTenant(t.handle, { schoolId: s.schoolId }, (tx) =>
      allocateNumber(tx, key),
    );
    expect(after.value).toBe(before.value + 1);
  });

  it('fails clearly for an unconfigured series', async () => {
    await expect(
      withTenant(t.handle, { schoolId: s.schoolId }, (tx) =>
        allocateNumber(tx, { branchId: s.branchId, series: 'nope', fiscalYear: s.fiscalYear }),
      ),
    ).rejects.toThrow(/not configured/);
  });

  it('computes the Indian financial year', () => {
    expect(fiscalYearOf(new Date('2027-03-31'))).toBe('2026-27');
    expect(fiscalYearOf(new Date('2027-04-01'))).toBe('2027-28');
  });
});
