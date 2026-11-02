import { and, asc, inArray, isNull, sql } from 'drizzle-orm';
import type { DbHandle } from './handle';
import { newId } from './ids';
import { outbox } from './schema';
import { withPlatform, type TenantTx } from './tenant';

/**
 * Transactional outbox (ADR-queues §6). Domain writes call `emit()` inside their transaction;
 * `relayOutbox()` later sends rows to Queues and marks them sent. The edge Worker relays right
 * after commit (waitUntil) and the jobs Worker sweeps every minute, so nothing is lost if the
 * request dies between commit and send. Delivery is at-least-once; consumers are idempotent.
 */
export async function emit(
  tx: TenantTx,
  queue: string,
  envelope: Record<string, unknown>,
): Promise<void> {
  await tx
    .insert(outbox)
    .values({
      schoolId: tx.ctx.schoolId,
      topic: queue,
      payload: { ...envelope, outboxNonce: newId() },
    });
}

export async function relayOutbox(
  db: DbHandle,
  send: (queue: string, bodies: unknown[]) => Promise<void>,
  limit = 500,
): Promise<number> {
  return withPlatform(db, { userId: 'system:outbox', reason: 'relay outbox' }, async (tx) => {
    // SKIP LOCKED lets the sweeper and request-time relays run concurrently without double sends.
    const rows = await tx
      .select({ id: outbox.id, topic: outbox.topic, payload: outbox.payload })
      .from(outbox)
      .where(isNull(outbox.sentAt))
      .orderBy(asc(outbox.id))
      .limit(limit)
      .for('update', { skipLocked: true });
    if (!rows.length) return 0;
    const byQueue = new Map<string, unknown[]>();
    for (const r of rows) byQueue.set(r.topic, [...(byQueue.get(r.topic) ?? []), r.payload]);
    for (const [q, bodies] of byQueue) await send(q, bodies);
    await tx
      .update(outbox)
      .set({ sentAt: sql`now()` })
      .where(
        and(
          inArray(
            outbox.id,
            rows.map((r) => r.id),
          ),
          isNull(outbox.sentAt),
        ),
      );
    return rows.length;
  });
}
