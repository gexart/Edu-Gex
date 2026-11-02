import { PGlite } from '@electric-sql/pglite';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import { drizzle } from 'drizzle-orm/pglite';
import * as schema from './schema';
import { RAW, type DbHandle, type Tx } from './handle';
import { runMigrations } from './migrate';
import { listMigrations, readMigration } from './node';

export interface TestDb {
  handle: DbHandle;
  pg: PGlite;
}

/**
 * In-memory Postgres (PGlite) with all migrations applied. After setup the session runs as
 * the `edugex_api` login role exactly like production; use asAdmin() for fixtures.
 */
export async function createTestDb(): Promise<TestDb> {
  const pg = await PGlite.create({ extensions: { pg_trgm } });
  await runMigrations(
    {
      exec: async (s) => {
        await pg.exec(s);
      },
      query: async <T>(s: string, p?: unknown[]) => (await pg.query<T>(s, p)).rows,
    },
    readMigration,
    await listMigrations(),
  );
  await pg.exec('set session authorization edugex_api');
  const db = drizzle(pg, { schema }) as unknown as Tx;
  return { handle: { [RAW]: db, driver: 'pglite', close: () => pg.close() }, pg };
}

/** Run as superuser on the shared PGlite connection, then drop back to edugex_api. */
export async function asAdmin<T>(t: TestDb, fn: (pg: PGlite) => Promise<T>): Promise<T> {
  await t.pg.exec('set session authorization postgres');
  try {
    return await fn(t.pg);
  } finally {
    await t.pg.exec('set session authorization edugex_api');
  }
}

/** Assert a DB error, looking through Drizzle's "Failed query" wrapper to the Postgres cause. */
export async function rejectsWithDb(p: Promise<unknown>, re: RegExp): Promise<void> {
  try {
    await p;
  } catch (e) {
    const msgs: string[] = [];
    for (let cur: unknown = e; cur instanceof Error; cur = (cur as Error).cause)
      msgs.push(cur.message);
    if (msgs.some((m) => re.test(m))) return;
    throw new Error(`Expected DB error ${re}, got: ${msgs.join(' <- ')}`);
  }
  throw new Error(`Expected DB error ${re}, but the query succeeded`);
}
