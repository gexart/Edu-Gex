import { schema, withPlatform } from '@edugex/db';
import { eq, sql } from 'drizzle-orm';
import type { JobDeps } from './runtime';

/**
 * Scheduled work (all times UTC; IST = UTC+5:30). Crons only enqueue or run small,
 * bounded maintenance; bulk work is fanned out to queues (ADR-queues §9).
 */
export type CronTask = (deps: JobDeps, at: Date, schoolIds: string[]) => Promise<void>;

const tasks: Record<string, CronTask[]> = {
  '0 5 * * 1-6': [], // 10:30 IST: absence alerts (attendance module registers)
  '30 1 * * *': [], // 07:00 IST: fee reminders, birthdays
  '0 18 * * *': [], // 23:30 IST: daily summaries, payment reconciliation
  '30 20 * * 0': [maintainPartitions], // Mon 02:00 IST: partitions, archival
};

export function registerCron(cron: keyof typeof tasks, task: CronTask) {
  tasks[cron]!.push(task);
}

async function activeSchools(deps: JobDeps): Promise<string[]> {
  return withPlatform(
    deps.db,
    { userId: 'system:cron', reason: 'list active schools' },
    async (tx) =>
      (
        await tx
          .select({ id: schema.school.id })
          .from(schema.school)
          .where(eq(schema.school.status, 'active'))
      ).map((r) => r.id),
    { readOnly: true },
  );
}

export async function runCron(deps: JobDeps, cron: string, at: Date) {
  const list = tasks[cron];
  if (!list?.length) return;
  const schools = await activeSchools(deps);
  for (const t of list) {
    try {
      await t(deps, at, schools);
    } catch (e) {
      deps.log('error', 'cron task failed', { cron, task: t.name, error: String(e) });
    }
  }
}

/** Keep 3 months of partitions ahead for every partitioned table. */
export const PARTITIONED_MONTHLY = ['audit_log'];
async function maintainPartitions(deps: JobDeps, at: Date) {
  // Partition DDL needs the table owner; the platform role calls a SECURITY DEFINER helper.
  await withPlatform(
    deps.db,
    { userId: 'system:cron', reason: 'partition maintenance' },
    async (tx) => {
      for (const t of PARTITIONED_MONTHLY) {
        await tx.execute(
          sql`select ensure_partitions_ahead(${t}, ${at.toISOString().slice(0, 10)}::date, 3)`,
        );
      }
    },
  );
}
