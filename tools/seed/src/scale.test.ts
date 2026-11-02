import { createTestDb } from '@edugex/db/testing';
import { describe, expect, it } from 'vitest';
import { seedDemo } from './seed';

// Opt-in: SEED_SCALE=50000 pnpm --filter @edugex/seed test
const N = Number(process.env.SEED_SCALE ?? 0);

describe.skipIf(!N)('seed at scale', () => {
  it(`seeds ${N} students`, async () => {
    const t = await createTestDb();
    const t0 = Date.now();
    const r = await seedDemo(t.handle, {
      students: N,
      today: new Date('2026-07-15'),
      password: 'test-password-123',
      log: (m) => console.log(`[seed] ${m}`),
    });
    (await import('node:fs')).writeFileSync(
      'seed-scale.txt',
      `SCALE ${N} students seeded in ${((Date.now() - t0) / 1000).toFixed(1)} s, sections=${r.counts.sections}, staff=${r.counts.staff}, guardians=${r.counts.guardians}
`,
    );
    expect(r.counts.students).toBe(N);
    await t.handle.close();
  }, 1_800_000);
});
