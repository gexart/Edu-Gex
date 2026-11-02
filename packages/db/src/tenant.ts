import { sql } from 'drizzle-orm';
import { RAW, type DbHandle, type Tx } from './handle';

export interface TenantCtx {
  schoolId: string;
  userId?: string | null;
  membershipId?: string | null;
  requestId?: string | null;
}

export type TenantTx = Tx & { readonly ctx: TenantCtx };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface TxOptions {
  readOnly?: boolean;
}

/**
 * Run `fn` in a transaction scoped to one school.
 *
 * In one round trip it switches to the `edugex_app` role and sets `app.school_id`, both
 * transaction-local (set_config(..., true)). Hyperdrive pools connections in transaction
 * mode, so nothing may be set at session level. When the transaction ends, Postgres
 * discards both settings and the connection drops back to the privilege-less
 * `edugex_api` login role. Postgres RLS then filters every tenant table on app.school_id.
 */
export async function withTenant<T>(
  h: DbHandle,
  ctx: TenantCtx,
  fn: (tx: TenantTx) => Promise<T>,
  opts: TxOptions = {},
): Promise<T> {
  if (!UUID.test(ctx.schoolId)) throw new Error('withTenant: invalid schoolId');
  return h[RAW].transaction(async (tx) => {
    if (opts.readOnly) await tx.execute(sql`set transaction read only`);
    await tx.execute(sql`select
      set_config('role', 'edugex_app', true),
      set_config('app.school_id', ${ctx.schoolId}, true),
      set_config('app.user_id', ${ctx.membershipId ?? ''}, true)`);
    return fn(Object.assign(tx, { ctx }) as unknown as TenantTx);
  });
}

export interface PlatformActor {
  userId: string;
  reason: string;
}

/**
 * Cross-tenant transaction as `edugex_platform` (Super Admin console, platform crons).
 * Callers must record an audit entry; the actor and reason are required for that.
 */
export async function withPlatform<T>(
  h: DbHandle,
  actor: PlatformActor,
  fn: (tx: Tx) => Promise<T>,
  opts: TxOptions = {},
): Promise<T> {
  if (!actor.userId || !actor.reason) throw new Error('withPlatform: actor and reason required');
  return h[RAW].transaction(async (tx) => {
    if (opts.readOnly) await tx.execute(sql`set transaction read only`);
    await tx.execute(
      sql`select set_config('role', 'edugex_platform', true), set_config('app.school_id', '', true)`,
    );
    return fn(tx);
  });
}

/**
 * Drizzle instance for the global identity tables used by Better Auth. The connection's
 * login role (edugex_api) has privileges only on auth_* tables, so tenant tables stay out of reach.
 */
export const authDrizzle = (h: DbHandle): Tx => h[RAW];
