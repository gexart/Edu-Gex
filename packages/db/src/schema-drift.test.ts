import { getTableConfig, type PgTable } from 'drizzle-orm/pg-core';
import { isTable } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import * as schema from './schema';
import { asAdmin, createTestDb, type TestDb } from './testing';

let t: TestDb;
beforeAll(async () => {
  t = await createTestDb();
});
afterAll(async () => t.handle.close());

/**
 * Migrations are hand-written SQL; the Drizzle schema must mirror them exactly.
 * Each Drizzle table's columns must exist in the database with the same nullability.
 */
describe('schema drift', () => {
  const tables = (Object.values(schema) as unknown[]).filter((v): v is PgTable => isTable(v));

  it('covers every Drizzle table', () => {
    expect(tables.length).toBeGreaterThan(10);
  });

  it('every Drizzle column exists in the migrated database with matching nullability', async () => {
    const cols = await asAdmin(
      t,
      async (pg) =>
        (
          await pg.query<{ table_name: string; column_name: string; is_nullable: string }>(
            `select table_name, column_name, is_nullable from information_schema.columns where table_schema = 'public'`,
          )
        ).rows,
    );
    const db = new Map(
      cols.map((c) => [`${c.table_name}.${c.column_name}`, c.is_nullable === 'YES']),
    );
    const problems: string[] = [];
    for (const table of tables) {
      const cfg = getTableConfig(table);
      for (const c of cfg.columns) {
        const key = `${cfg.name}.${c.name}`;
        if (!db.has(key)) problems.push(`missing column ${key}`);
        else if (c.notNull === db.get(key)) problems.push(`nullability differs on ${key}`);
      }
    }
    expect(problems).toEqual([]);
  });
});
