export interface SqlExec {
  exec(sql: string): Promise<void>;
  query<T>(sql: string, params?: unknown[]): Promise<T[]>;
}

/** Apply pending migrations (from `list`, in filename order), each in its own transaction. */
export async function runMigrations(
  db: SqlExec,
  read: (file: string) => Promise<string>,
  list: string[],
): Promise<string[]> {
  await db.exec(
    'create table if not exists _migrations (name text primary key, applied_at timestamptz not null default now())',
  );
  const done = new Set(
    (await db.query<{ name: string }>('select name from _migrations')).map((r) => r.name),
  );
  const applied: string[] = [];
  for (const m of list) {
    if (done.has(m)) continue;
    const body = await read(m);
    await db.exec(`begin;\n${body}\n;\ninsert into _migrations(name) values ('${m}');\ncommit;`);
    applied.push(m);
  }
  return applied;
}
