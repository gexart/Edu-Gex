import { z } from 'zod';

/**
 * Queue message envelope (ADR-queues). Payloads carry IDs only, never PII:
 * Cloudflare Queues storage is not India-resident (DECISIONS.md, data residency).
 */
export const QUEUES = [
  'import',
  'pdf',
  'notify-fanout',
  'send-urgent',
  'send-bulk',
  'readmodel',
  'payments',
  'archive',
] as const;
export type QueueName = (typeof QUEUES)[number];

const id = z.uuid();

export const MessageBodies = {
  'import.chunk': z.object({
    jobId: id,
    kind: z.enum(['students', 'staff', 'marks', 'fees_opening']),
    stagingKey: z.string(),
    from: z.number().int(),
    to: z.number().int(),
  }),
  'pdf.render': z.object({
    jobId: id,
    kind: z.enum(['report_card', 'receipt', 'id_card', 'admit_card', 'payslip', 'tc']),
    ids: z.array(id).max(50),
    options: z.record(z.string(), z.unknown()).default({}),
  }),
  'notify.fanout': z.object({
    notificationId: id,
    audience: z.record(z.string(), z.unknown()),
    category: z.string(),
    urgent: z.boolean().default(false),
  }),
  'notify.send': z.object({
    notificationId: id,
    channel: z.enum(['sms', 'whatsapp', 'email', 'push']),
    recipientIds: z.array(id).max(200),
    templateKey: z.string(),
    vars: z.record(z.string(), z.string()).default({}),
  }),
  'readmodel.update': z.object({ topic: z.string(), keys: z.record(z.string(), z.string()) }),
  'payments.webhook': z.object({ eventRowId: id }),
  'archive.partition': z.object({
    table: z.string(),
    partition: z.string(),
    from: z.number().int(),
    limit: z.number().int(),
  }),
} as const;
export type MessageType = keyof typeof MessageBodies;
export type MessageBody<T extends MessageType> = z.infer<(typeof MessageBodies)[T]>;

export const EnvelopeSchema = z.object({
  v: z.literal(1),
  type: z.string(),
  schoolId: id,
  idempotencyKey: z.string().min(8).max(200),
  requestedBy: z.string().nullable(),
  traceId: z.string(),
  jobId: id.optional(),
  chunk: z
    .object({ index: z.number().int().nonnegative(), total: z.number().int().positive() })
    .optional(),
  body: z.unknown(),
});
export type Envelope<T = unknown> = Omit<z.infer<typeof EnvelopeSchema>, 'body'> & { body: T };

export function envelope<T extends MessageType>(
  type: T,
  schoolId: string,
  body: MessageBody<T>,
  meta: {
    idempotencyKey: string;
    requestedBy?: string | null;
    traceId?: string;
    jobId?: string;
    chunk?: { index: number; total: number };
  },
): Envelope<MessageBody<T>> {
  const parsed = MessageBodies[type].parse(body) as MessageBody<T>;
  return {
    v: 1,
    type,
    schoolId,
    idempotencyKey: meta.idempotencyKey,
    requestedBy: meta.requestedBy ?? null,
    traceId: meta.traceId ?? meta.idempotencyKey,
    ...(meta.jobId ? { jobId: meta.jobId } : {}),
    ...(meta.chunk ? { chunk: meta.chunk } : {}),
    body: parsed,
  };
}

/** Parse and validate an incoming envelope and its body. Throws on bad input (sent to DLQ). */
export function openEnvelope<T extends MessageType>(
  raw: unknown,
  type: T,
): Envelope<MessageBody<T>> {
  const env = EnvelopeSchema.parse(raw);
  if (env.type !== type) throw new Error(`Expected ${type}, got ${env.type}`);
  return { ...env, body: MessageBodies[type].parse(env.body) as MessageBody<T> };
}

/** Split `total` items into chunk ranges of `size` (used to enqueue bulk jobs). */
export function chunkRanges(
  total: number,
  size: number,
): { index: number; from: number; to: number }[] {
  if (size <= 0) throw new Error('chunk size must be positive');
  const out: { index: number; from: number; to: number }[] = [];
  for (let from = 0, index = 0; from < total; from += size, index++) {
    out.push({ index, from, to: Math.min(from + size, total) });
  }
  return out;
}

export function chunk<T>(items: readonly T[], size: number): T[][] {
  return chunkRanges(items.length, size).map((r) => items.slice(r.from, r.to));
}

/** Exponential backoff with jitter (seconds), capped at the Queues max delay (24h). */
export function backoffSeconds(attempt: number, base = 10, cap = 3600): number {
  const exp = Math.min(cap, base * 2 ** Math.max(0, attempt - 1));
  return Math.min(86400, Math.round(exp / 2 + Math.random() * (exp / 2)));
}
