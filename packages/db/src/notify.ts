import { envelope } from '@edugex/core';
import { newId } from './ids';
import { emit } from './outbox';
import { externalCharge, notification, type Audience } from './schema';
import type { TenantTx } from './tenant';

export interface NotifyInput {
  category: string;
  templateKey: string;
  vars?: Record<string, string>;
  audience: Audience;
  urgent?: boolean;
  channels?: ('inapp' | 'push' | 'sms' | 'whatsapp' | 'email')[];
  /** Same key within a school is delivered once (e.g. `absence:<student>:<date>`). */
  dedupeKey?: string;
  source: string;
  ref?: Record<string, unknown>;
}

/**
 * Request a notification from any module. It is stored and fanned out after commit by the
 * communication module (template registry, budgets, quiet hours, channels). Payloads hold ids
 * only. Returns null when the dedupe key was already used.
 */
export async function queueNotification(tx: TenantTx, n: NotifyInput): Promise<string | null> {
  const id = newId();
  const rows = await tx
    .insert(notification)
    .values({
      id,
      schoolId: tx.ctx.schoolId,
      category: n.category,
      templateKey: n.templateKey,
      vars: n.vars ?? {},
      audience: n.audience,
      urgent: n.urgent ?? false,
      channels: n.channels ?? null,
      dedupeKey: n.dedupeKey ?? null,
      createdBy: tx.ctx.membershipId ?? null,
      source: n.source,
      ref: n.ref ?? null,
    })
    .onConflictDoNothing()
    .returning({ id: notification.id });
  if (!rows.length) return null;
  await emit(
    tx,
    'notify-fanout',
    envelope(
      'notify.fanout',
      tx.ctx.schoolId,
      {
        notificationId: id,
        audience: n.audience as Record<string, unknown>,
        category: n.category,
        urgent: n.urgent ?? false,
      },
      { idempotencyKey: `notify:${id}` },
    ),
  );
  return id;
}

export interface ChargeInput {
  studentId: string;
  source: 'transport' | 'hostel' | 'library' | 'inventory' | 'activity' | 'other';
  refId?: string | null;
  feeHeadCode: string;
  description: string;
  amountPaise: number;
  period?: string | null;
  dueOn?: string | null;
}

/** Post a charge for the fees module to bill (idempotent on source+ref+period). */
export async function postCharge(tx: TenantTx, c: ChargeInput): Promise<void> {
  if (!Number.isInteger(c.amountPaise) || c.amountPaise < 0)
    throw new Error('amountPaise must be a non-negative integer');
  await tx
    .insert(externalCharge)
    .values({
      id: newId(),
      schoolId: tx.ctx.schoolId,
      studentId: c.studentId,
      source: c.source,
      refId: c.refId ?? null,
      feeHeadCode: c.feeHeadCode,
      description: c.description,
      amountPaise: c.amountPaise,
      period: c.period ?? null,
      dueOn: c.dueOn ?? null,
    })
    .onConflictDoNothing();
}
