import { readdir, readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
export const migrationsDir = join(here, '..', 'migrations');
export const readMigration = (file: string) => readFile(join(migrationsDir, file), 'utf8');

/** Migrations are applied in filename order (NNNN_name.sql). Module teams own number ranges. */
export async function listMigrations(): Promise<string[]> {
  return (await readdir(migrationsDir)).filter((f) => /^\d{4}_[a-z0-9_]+\.sql$/.test(f)).sort();
}
