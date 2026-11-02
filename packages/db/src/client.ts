import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema';
import { RAW, type DbHandle, type Tx } from './handle';

export interface ConnectOptions {
  /** Max connections for this client. In Workers keep it small; Hyperdrive pools upstream. */
  max?: number;
}

/** Connect via a Hyperdrive binding's connectionString (Workers) or a plain URL (Node tools). */
export function createDb(connectionString: string, opts: ConnectOptions = {}): DbHandle {
  const client = postgres(connectionString, {
    max: opts.max ?? 5,
    fetch_types: false,
    prepare: true,
  });
  const db = drizzle(client, { schema }) as unknown as Tx;
  return { [RAW]: db, driver: 'postgres', close: () => client.end({ timeout: 5 }) };
}
