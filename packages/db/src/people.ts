import { and, eq, isNull } from 'drizzle-orm';
import type { Tx } from './handle';
import { newId } from './ids';
import { academicYear, authUser, studentTimeline } from './schema';
import type { TenantTx } from './tenant';

/** The school's current academic year (one per school, enforced by a partial unique index). */
export async function currentYear(tx: TenantTx) {
  const y = (
    await tx.select().from(academicYear).where(eq(academicYear.isCurrent, true)).limit(1)
  )[0];
  if (!y) throw new Error('No current academic year configured');
  return y;
}

export async function addTimeline(
  tx: TenantTx,
  studentId: string,
  kind: string,
  title: string,
  ref?: Record<string, unknown>,
) {
  await tx
    .insert(studentTimeline)
    .values({ id: newId(), schoolId: tx.ctx.schoolId, studentId, kind, title, ref: ref ?? null });
}

const phoneEmail = (phone: string) => `${phone.replace(/\D/g, '')}@phone.edugex.invalid`;

/**
 * Global identity for a phone-only user (parents, students). The same phone at two schools maps
 * to one identity with two memberships. Must run on the auth tables (authDrizzle), not inside
 * a tenant transaction.
 */
export async function upsertPhoneUser(tx: Tx, phone: string, name: string): Promise<string> {
  const existing = (
    await tx
      .select({ id: authUser.id })
      .from(authUser)
      .where(eq(authUser.phoneNumber, phone))
      .limit(1)
  )[0];
  if (existing) return existing.id;
  const id = newId();
  await tx
    .insert(authUser)
    .values({
      id,
      name,
      email: phoneEmail(phone),
      emailVerified: false,
      phoneNumber: phone,
      phoneNumberVerified: false,
    })
    .onConflictDoNothing();
  const again = (
    await tx
      .select({ id: authUser.id })
      .from(authUser)
      .where(eq(authUser.phoneNumber, phone))
      .limit(1)
  )[0];
  return again?.id ?? id;
}

export const notDeleted = <T extends { deletedAt: unknown }>(t: T) => isNull(t.deletedAt as never);
export const both = and;
