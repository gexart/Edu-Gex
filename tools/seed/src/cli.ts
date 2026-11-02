// pnpm seed -- --students 50000 [--slug demo]
// Needs DATABASE_URL (the edugex_api login, as the app uses) with migrations already applied.
import { createDb } from '@edugex/db';
import { DEMO_PASSWORD, seedDemo } from './seed.ts';

const arg = (name: string, def?: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : def;
};

const url = process.env.DATABASE_URL;
if (!url) {
  console.error('Set DATABASE_URL (postgres://edugex_api:...@host:5432/db)');
  process.exit(1);
}
if (/prod/i.test(url) && !process.argv.includes('--i-know-this-is-not-production')) {
  console.error('Refusing to seed a database whose URL mentions "prod".');
  process.exit(1);
}

const db = createDb(url, { max: 4 });
const r = await seedDemo(db, {
  students: Number(arg('students', '2000')),
  slug: arg('slug', 'demo'),
  log: (m) => console.log(`[seed] ${m}`),
});
console.log(`\nDemo accounts (password ${DEMO_PASSWORD}):`);
for (const a of r.accounts)
  console.log(`  ${a.role.padEnd(16)} ${a.email}${a.phone ? `  (OTP: ${a.phone})` : ''}`);
await db.close();
