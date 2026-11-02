import { and, eq, sql } from 'drizzle-orm';
import { numberSeries } from './schema';
import type { TenantTx } from './tenant';

export interface SeriesKey {
  branchId: string;
  series: string;
  fiscalYear: string;
  /** Optional shard (e.g. cashier counter "C1"), used only if one row becomes a hotspot. */
  counterPrefix?: string;
}

/**
 * Allocate the next number in a gapless series. The UPDATE takes a row lock that is held until
 * the caller's transaction commits, so concurrent payments queue on this row; if the payment
 * rolls back, the number is released with it (no gaps). Keep the surrounding txn short.
 */
export async function allocateNumber(
  tx: TenantTx,
  key: SeriesKey,
): Promise<{ value: number; formatted: string }> {
  const counterPrefix = key.counterPrefix ?? '';
  const rows = await tx
    .update(numberSeries)
    .set({ nextValue: sql`${numberSeries.nextValue} + 1`, updatedAt: sql`now()` })
    .where(
      and(
        eq(numberSeries.branchId, key.branchId),
        eq(numberSeries.series, key.series),
        eq(numberSeries.fiscalYear, key.fiscalYear),
        eq(numberSeries.counterPrefix, counterPrefix),
      ),
    )
    .returning({
      next: numberSeries.nextValue,
      prefix: numberSeries.prefix,
      pad: numberSeries.pad,
    });
  const r = rows[0];
  if (!r) throw new Error(`Number series ${key.series}/${key.fiscalYear} is not configured`);
  const value = r.next - 1;
  return { value, formatted: `${r.prefix}${counterPrefix}${String(value).padStart(r.pad, '0')}` };
}

/** Indian financial year label for a date, e.g. 2026-07-15 → "2026-27". */
export function fiscalYearOf(d: Date): string {
  const y = d.getUTCMonth() >= 3 ? d.getUTCFullYear() : d.getUTCFullYear() - 1;
  return `${y}-${String((y + 1) % 100).padStart(2, '0')}`;
}
