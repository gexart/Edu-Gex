import { newId, schema, type TenantTx } from '@edugex/db';
import type { Context } from 'hono';
import type { AppEnv } from '../types';

export interface AuditEntry {
  action: string;
  entity: string;
  entityId?: string | null;
  before?: unknown;
  after?: unknown;
}

const REDACT = /password|secret|token|otp|aadhaar|pan_number|bank_account/i;

/** Strip secrets before they reach the immutable log. */
export function redact(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(redact);
  if (v && typeof v === 'object' && !(v instanceof Date)) {
    return Object.fromEntries(
      Object.entries(v).map(([k, x]) => [k, REDACT.test(k) ? '[redacted]' : redact(x)]),
    );
  }
  return v;
}

/** Write an audit row inside the same transaction as the change it describes. */
export async function audit(tx: TenantTx, c: Context<AppEnv>, e: AuditEntry): Promise<void> {
  const member = c.get('member');
  await tx.insert(schema.auditLog).values({
    id: newId(),
    schoolId: tx.ctx.schoolId,
    at: c.get('deps').now(),
    actorUserId: c.get('userId'),
    actorMembershipId: member?.membershipId ?? null,
    impersonatorUserId: c.get('impersonatedBy'),
    action: e.action,
    entity: e.entity,
    entityId: e.entityId ?? null,
    before: e.before === undefined ? null : (redact(e.before) as object),
    after: e.after === undefined ? null : (redact(e.after) as object),
    ip: c.req.header('cf-connecting-ip') ?? null,
    userAgent: c.req.header('user-agent')?.slice(0, 300) ?? null,
    requestId: c.get('requestId'),
  });
}
