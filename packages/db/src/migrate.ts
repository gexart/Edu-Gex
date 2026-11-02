/** Ordered list of migrations. Each runner (Node CLI, PGlite tests) reads the SQL itself. */
export const MIGRATIONS = ['0001_core.sql', '0002_partition_admin.sql', '0003_people.sql'] as const;

export interface SqlExec {
  exec(sql: string): Promise<void>;
  query<T>(sql: string, params?: unknown[]): Promise<T[]>;
}

export async function runMigrations(
  db: SqlExec,
  read: (file: string) => Promise<string>,
): Promise<string[]> {
  await db.exec(
    'create table if not exists _migrations (name text primary key, applied_at timestamptz not null default now())',
  );
  const done = new Set(
    (await db.query<{ name: string }>('select name from _migrations')).map((r) => r.name),
  );
  const applied: string[] = [];
  for (const m of MIGRATIONS) {
    if (done.has(m)) continue;
    const body = await read(m);
    await db.exec(`begin;\n${body}\n;\ninsert into _migrations(name) values ('${m}');\ncommit;`);
    applied.push(m);
  }
  return applied;
}
