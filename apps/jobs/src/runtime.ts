import { backoffSeconds, EnvelopeSchema, type Envelope, type QueueName } from '@edugex/core';
import {
  claimChunk,
  completeChunk,
  failChunk,
  withTenant,
  type DbHandle,
  type TenantTx,
} from '@edugex/db';

export interface FileStore {
  put(
    key: string,
    body: ArrayBuffer | Uint8Array | string | ReadableStream,
    contentType?: string,
  ): Promise<void>;
  get(
    key: string,
  ): Promise<{ text(): Promise<string>; arrayBuffer(): Promise<ArrayBuffer> } | null>;
}

export interface JobDeps {
  db: DbHandle;
  files: FileStore;
  send(q: QueueName, bodies: unknown[], opts?: { delaySeconds?: number }): Promise<void>;
  /** Push a realtime update (job progress, live counts) to a Durable Object room. */
  publish(room: string, msg: unknown): Promise<void>;
  now(): Date;
  log(level: 'info' | 'warn' | 'error', msg: string, extra?: Record<string, unknown>): void;
  environment: string;
}

/** Throw for input that will never succeed (bad payload, missing record): no retries. */
export class PermanentError extends Error {}

export type Handler = (deps: JobDeps, env: Envelope, attempt: number) => Promise<void>;
const handlers = new Map<string, Handler>();
export const registerHandler = (type: string, h: Handler) => handlers.set(type, h);
export const hasHandler = (type: string) => handlers.has(type);

export interface QueueMessage {
  id: string;
  body: unknown;
  attempts: number;
  ack(): void;
  retry(opts?: { delaySeconds?: number }): void;
}

/**
 * Process one consumer batch. Each message is acked or retried individually so one bad
 * message never redelivers its healthy neighbours.
 */
export async function processBatch(
  deps: JobDeps,
  messages: readonly QueueMessage[],
  maxRetries: number,
): Promise<void> {
  for (const msg of messages) {
    let env: Envelope | null = null;
    try {
      env = EnvelopeSchema.parse(msg.body) as Envelope;
      const h = handlers.get(env.type);
      if (!h) throw new PermanentError(`No handler for ${env.type}`);
      await h(deps, env, msg.attempts);
      msg.ack();
    } catch (e) {
      const err = e instanceof Error ? e : new Error(String(e));
      const permanent =
        err instanceof PermanentError || (e as { name?: string })?.name === 'ZodError';
      const last = msg.attempts >= maxRetries + 1;
      deps.log(permanent || last ? 'error' : 'warn', 'message failed', {
        type: env?.type,
        schoolId: env?.schoolId,
        jobId: env?.jobId,
        chunk: env?.chunk?.index,
        attempt: msg.attempts,
        permanent,
        error: err.message,
      });
      if (env?.jobId && env.chunk) {
        await withTenant(deps.db, { schoolId: env.schoolId }, (tx) =>
          failChunk(tx, env!.jobId!, env!.chunk!.index, err.message, permanent),
        ).catch(() => undefined);
      }
      if (permanent) msg.ack();
      else msg.retry({ delaySeconds: backoffSeconds(msg.attempts) });
    }
  }
}

/**
 * Run a chunk's work exactly once: claim → work → complete in ONE transaction. A redelivered
 * chunk that already completed is skipped; a crash mid-way rolls everything back.
 */
export async function withChunk(
  deps: JobDeps,
  env: Envelope,
  work: (tx: TenantTx) => Promise<{ failedItems?: number } | void>,
): Promise<'done' | 'skipped'> {
  if (!env.jobId || !env.chunk) {
    await withTenant(deps.db, { schoolId: env.schoolId }, async (tx) => {
      await work(tx);
    });
    return 'done';
  }
  const { jobId, chunk } = env as Required<Pick<Envelope, 'jobId' | 'chunk'>> & Envelope;
  const outcome = await withTenant(deps.db, { schoolId: env.schoolId }, async (tx) => {
    if ((await claimChunk(tx, jobId, chunk.index)) === 'skip') return 'skipped' as const;
    const r = await work(tx);
    await completeChunk(tx, jobId, chunk.index, (r && r.failedItems) || 0);
    return 'done' as const;
  });
  if (outcome === 'done')
    await deps
      .publish(`job:${jobId}`, { jobId, chunk: chunk.index, total: chunk.total })
      .catch(() => undefined);
  return outcome;
}

/** DLQ: messages that exhausted retries. Mark their chunk dead so the job can finish as partial. */
export async function processDeadLetters(
  deps: JobDeps,
  messages: readonly QueueMessage[],
): Promise<void> {
  for (const msg of messages) {
    const parsed = EnvelopeSchema.safeParse(msg.body);
    if (parsed.success && parsed.data.jobId && parsed.data.chunk) {
      const env = parsed.data;
      await withTenant(deps.db, { schoolId: env.schoolId }, (tx) =>
        failChunk(tx, env.jobId!, env.chunk!.index, 'exhausted retries (dead-lettered)', true),
      ).catch((e) => deps.log('error', 'dlq bookkeeping failed', { error: String(e) }));
    }
    deps.log('error', 'dead letter', {
      type: parsed.success ? parsed.data.type : 'unparseable',
      schoolId: parsed.success ? parsed.data.schoolId : null,
    });
    msg.ack();
  }
}
