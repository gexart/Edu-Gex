import type { QueueName } from '@edugex/core';
import { createDb, relayOutbox } from '@edugex/db';
import { runCron } from './crons';
import './handlers';
import { processBatch, processDeadLetters, type JobDeps } from './runtime';

export * from './workflows';

const BINDING: Record<QueueName, keyof Env> = {
  import: 'Q_IMPORT',
  pdf: 'Q_PDF',
  'notify-fanout': 'Q_NOTIFY_FANOUT',
  'send-urgent': 'Q_SEND_URGENT',
  'send-bulk': 'Q_SEND_BULK',
  readmodel: 'Q_READMODEL',
  payments: 'Q_PAYMENTS',
  archive: 'Q_ARCHIVE',
};

/** max_retries per queue, mirrored from wrangler.jsonc so the runtime knows the final attempt. */
const MAX_RETRIES: Record<string, number> = {
  import: 5,
  pdf: 5,
  'notify-fanout': 3,
  'send-urgent': 8,
  'send-bulk': 8,
  readmodel: 10,
  payments: 10,
  archive: 5,
};

export function depsFromEnv(env: Env): JobDeps {
  const db = createDb(env.HYPERDRIVE.connectionString, { max: 3 });
  return {
    db,
    files: {
      put: async (key, body, contentType) => {
        await env.FILES.put(key, body, contentType ? { httpMetadata: { contentType } } : undefined);
      },
      get: (key) => env.FILES.get(key),
    },
    send: async (q, bodies, opts) => {
      const p = env[BINDING[q]] as Queue;
      for (let i = 0; i < bodies.length; i += 50) {
        await p.sendBatch(
          bodies.slice(i, i + 50).map((body) => ({ body, delaySeconds: opts?.delaySeconds })),
        );
      }
    },
    publish: async (room, msg) => {
      const stub = env.REALTIME.get(env.REALTIME.idFromName(room)) as unknown as {
        publish(m: unknown): Promise<number>;
      };
      await stub.publish(msg);
    },
    now: () => new Date(),
    log: (level, msg, extra) =>
      console[level === 'error' ? 'error' : 'log'](JSON.stringify({ level, msg, ...extra })),
    environment: env.ENVIRONMENT,
  };
}

/** Queue names look like edugex-<queue>[-env]; strip prefix/suffix to get the logical name. */
export const logicalQueue = (name: string) =>
  name.replace(/^edugex-/, '').replace(/-(dev|staging)$/, '');

export default {
  async queue(batch, env, ctx) {
    const deps = depsFromEnv(env);
    try {
      const q = logicalQueue(batch.queue);
      if (q === 'dlq') await processDeadLetters(deps, batch.messages);
      else await processBatch(deps, batch.messages, MAX_RETRIES[q] ?? 3);
    } finally {
      ctx.waitUntil(deps.db.close());
    }
  },

  async scheduled(event, env, ctx) {
    const deps = depsFromEnv(env);
    try {
      if (event.cron === '* * * * *') {
        await relayOutbox(deps.db, (q, bodies) => deps.send(q as QueueName, bodies));
      } else {
        await runCron(deps, event.cron, new Date(event.scheduledTime));
      }
    } finally {
      ctx.waitUntil(deps.db.close());
    }
  },
} satisfies ExportedHandler<Env>;
