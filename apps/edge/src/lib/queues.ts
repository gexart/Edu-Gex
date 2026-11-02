import type { QueueName } from '@edugex/core';

export type { QueueName };

/** Producer side of Cloudflare Queues, narrowed to what we use (tests pass a recorder). */
export interface QueuePort {
  send(q: QueueName, body: unknown, opts?: { delaySeconds?: number }): Promise<void>;
  sendBatch(q: QueueName, bodies: unknown[]): Promise<void>;
}

type Producer = {
  send(b: unknown, o?: { delaySeconds?: number }): Promise<unknown>;
  sendBatch(m: { body: unknown }[]): Promise<unknown>;
};

const BINDING: Record<QueueName, string> = {
  import: 'Q_IMPORT',
  pdf: 'Q_PDF',
  'notify-fanout': 'Q_NOTIFY_FANOUT',
  'send-urgent': 'Q_SEND_URGENT',
  'send-bulk': 'Q_SEND_BULK',
  readmodel: 'Q_READMODEL',
  payments: 'Q_PAYMENTS',
  archive: 'Q_ARCHIVE',
};

/** sendBatch is capped at 100 messages / 256 KB per call (Queues limits); we chunk at 50. */
export function queuesFromEnv(env: Record<string, unknown>): QueuePort {
  const get = (q: QueueName) => {
    const p = env[BINDING[q]] as Producer | undefined;
    if (!p) throw new Error(`Queue binding ${BINDING[q]} missing`);
    return p;
  };
  return {
    send: async (q, body, opts) => {
      await get(q).send(body, opts);
    },
    sendBatch: async (q, bodies) => {
      for (let i = 0; i < bodies.length; i += 50) {
        await get(q).sendBatch(bodies.slice(i, i + 50).map((body) => ({ body })));
      }
    },
  };
}
