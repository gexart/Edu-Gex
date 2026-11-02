import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core';
import type * as schema from './schema';

export type Schema = typeof schema;
/** A Drizzle database or transaction bound to the EduGex schema. */
export type Tx = PgDatabase<PgQueryResultHKT, Schema>;

/** Hidden key: only this package can reach the raw client. */
export const RAW: unique symbol = Symbol('edugex.raw');

/**
 * Opaque database handle. It has no query methods on purpose: callers must go through
 * withTenant() / withPlatform() (or authDrizzle() for the global identity tables).
 */
export interface DbHandle {
  readonly [RAW]: Tx;
  readonly driver: 'postgres' | 'pglite';
  close(): Promise<void>;
}
