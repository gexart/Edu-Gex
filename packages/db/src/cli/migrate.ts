import postgres from 'postgres';
import { runMigrations } from '../migrate.ts';
import { listMigrations, readMigration } from '../node.ts';

const url = process.env.DATABASE_URL_ADMIN;
if (!url) {
  console.error('Set DATABASE_URL_ADMIN (the schema owner role) to run migrations.');
  process.exit(1);
}
const sql = postgres(url, { max: 1 });
const applied = await runMigrations(
  {
    exec: async (s) => {
      await sql.unsafe(s);
    },
    query: async <T>(s: string, p?: unknown[]) =>
      (await sql.unsafe(s, p as never[])) as unknown as T[],
  },
  readMigration,
  await listMigrations(),
);
console.log(applied.length ? `Applied: ${applied.join(', ')}` : 'Up to date');
await sql.end();
