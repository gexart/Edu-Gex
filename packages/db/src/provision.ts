import { ROLE_DEFS, ROLE_KEYS, roleGrants, type RoleKey } from '@edugex/core';
import { and, eq } from 'drizzle-orm';
import type { Tx } from './handle';
import { newId } from './ids';
import {
  academicYear,
  authAccount,
  authUser,
  branch,
  gradingScheme,
  membership,
  membershipRole,
  numberSeries,
  role,
  school,
} from './schema';

/** Board grading presets. Templates for other boards are configuration, not code. */
export const GRADING_PRESETS: Record<
  string,
  { name: string; bands: { grade: string; min: number; max: number; point?: number }[] }
> = {
  CBSE: {
    name: 'CBSE 9-point (A1–E)',
    bands: [
      { grade: 'A1', min: 91, max: 100, point: 10 },
      { grade: 'A2', min: 81, max: 90.99, point: 9 },
      { grade: 'B1', min: 71, max: 80.99, point: 8 },
      { grade: 'B2', min: 61, max: 70.99, point: 7 },
      { grade: 'C1', min: 51, max: 60.99, point: 6 },
      { grade: 'C2', min: 41, max: 50.99, point: 5 },
      { grade: 'D', min: 33, max: 40.99, point: 4 },
      { grade: 'E', min: 0, max: 32.99, point: 0 },
    ],
  },
  WBBSE: {
    name: 'WBBSE (AA–D)',
    bands: [
      { grade: 'AA', min: 90, max: 100 },
      { grade: 'A+', min: 80, max: 89.99 },
      { grade: 'A', min: 60, max: 79.99 },
      { grade: 'B+', min: 45, max: 59.99 },
      { grade: 'B', min: 35, max: 44.99 },
      { grade: 'C', min: 25, max: 34.99 },
      { grade: 'D', min: 0, max: 24.99 },
    ],
  },
  ICSE: {
    name: 'ICSE (1–9)',
    bands: [
      { grade: '1', min: 90, max: 100 },
      { grade: '2', min: 80, max: 89.99 },
      { grade: '3', min: 70, max: 79.99 },
      { grade: '4', min: 60, max: 69.99 },
      { grade: '5', min: 50, max: 59.99 },
      { grade: '6', min: 40, max: 49.99 },
      { grade: '7', min: 33, max: 39.99 },
      { grade: '8', min: 20, max: 32.99 },
      { grade: '9', min: 0, max: 19.99 },
    ],
  },
};

export interface ProvisionInput {
  slug: string;
  name: string;
  board?: 'CBSE' | 'ICSE' | 'WBBSE' | 'STATE' | 'IB' | 'OTHER';
  /** Academic year label & dates; default April–March containing `today`. */
  today?: Date;
}

export function academicYearFor(d: Date): {
  name: string;
  startsOn: string;
  endsOn: string;
  fiscal: string;
} {
  const y = d.getUTCMonth() >= 3 ? d.getUTCFullYear() : d.getUTCFullYear() - 1;
  return {
    name: `${y}-${String((y + 1) % 100).padStart(2, '0')}`,
    startsOn: `${y}-04-01`,
    endsOn: `${y + 1}-03-31`,
    fiscal: `${y}-${String((y + 1) % 100).padStart(2, '0')}`,
  };
}

/**
 * Create a school with its main branch, current academic year, the 20 system roles,
 * grading presets and number series. Must run inside withPlatform().
 */
export async function provisionSchool(tx: Tx, input: ProvisionInput) {
  const schoolId = newId();
  const branchId = newId();
  const ay = academicYearFor(input.today ?? new Date());
  await tx
    .insert(school)
    .values({ id: schoolId, slug: input.slug, name: input.name, board: input.board ?? 'CBSE' });
  await tx
    .insert(branch)
    .values({ id: branchId, schoolId, code: 'MAIN', name: 'Main campus', isMain: true });
  const yearId = newId();
  await tx.insert(academicYear).values({
    id: yearId,
    schoolId,
    name: ay.name,
    startsOn: ay.startsOn,
    endsOn: ay.endsOn,
    isCurrent: true,
  });

  const roleIds = {} as Record<RoleKey, string>;
  const roleRows = ROLE_KEYS.filter((k) => k !== 'super_admin').map((key) => {
    const id = newId();
    roleIds[key] = id;
    return {
      id,
      schoolId,
      key,
      name: ROLE_DEFS[key].label,
      isSystem: true,
      baseRole: key,
      grants: roleGrants(key),
      requiresMfa: ROLE_DEFS[key].mfa,
    };
  });
  await tx.insert(role).values(roleRows);

  await tx.insert(gradingScheme).values(
    Object.entries(GRADING_PRESETS).map(([board, p]) => ({
      id: newId(),
      schoolId,
      name: p.name,
      board,
      bands: p.bands,
    })),
  );
  const series: [string, string][] = [
    ['receipt', 'RCT/'],
    ['admission', 'ADM/'],
    ['tc', 'TC/'],
    ['enquiry', 'ENQ/'],
    ['application', 'APP/'],
    ['refund', 'RFD/'],
    ['voucher', 'VCH/'],
    ['gatepass', 'GP/'],
  ];
  await tx.insert(numberSeries).values(
    series.map(([s, prefix]) => ({
      schoolId,
      branchId,
      series: s,
      fiscalYear: ay.fiscal,
      prefix: `${prefix}${ay.fiscal}/`,
      pad: 5,
    })),
  );
  return { schoolId, branchId, academicYearId: yearId, fiscalYear: ay.fiscal, roleIds };
}

export interface NewUser {
  name: string;
  email: string;
  phone?: string | null;
  username?: string | null;
  /** Pre-hashed password (Better Auth scrypt format). Omit for OTP-only users (parents/students). */
  passwordHash?: string | null;
  isPlatformAdmin?: boolean;
}

/** Create (or reuse by email) a global identity. Runs on the auth tables (edugex_api grants). */
export async function upsertUser(tx: Tx, u: NewUser): Promise<string> {
  const existing = (
    await tx.select({ id: authUser.id }).from(authUser).where(eq(authUser.email, u.email)).limit(1)
  )[0];
  if (existing) return existing.id;
  const id = newId();
  await tx.insert(authUser).values({
    id,
    name: u.name,
    email: u.email,
    emailVerified: true,
    phoneNumber: u.phone ?? null,
    phoneNumberVerified: Boolean(u.phone),
    username: u.username ?? null,
    displayUsername: u.username ?? null,
    isPlatformAdmin: u.isPlatformAdmin ?? false,
    role: u.isPlatformAdmin ? 'platform' : null,
  });
  if (u.passwordHash) {
    await tx.insert(authAccount).values({
      id: newId(),
      userId: id,
      accountId: id,
      providerId: 'credential',
      password: u.passwordHash,
    });
  }
  return id;
}

/** Add a member with roles to a school (inside withTenant or withPlatform). */
export async function addMember(
  tx: Tx,
  m: {
    schoolId: string;
    userId: string;
    displayName: string;
    roleIds: string[];
    staffId?: string | null;
    studentId?: string | null;
    guardianId?: string | null;
  },
): Promise<string> {
  const existing = (
    await tx
      .select({ id: membership.id })
      .from(membership)
      .where(and(eq(membership.schoolId, m.schoolId), eq(membership.userId, m.userId)))
      .limit(1)
  )[0];
  const id = existing?.id ?? newId();
  if (!existing) {
    await tx.insert(membership).values({
      id,
      schoolId: m.schoolId,
      userId: m.userId,
      displayName: m.displayName,
      staffId: m.staffId ?? null,
      studentId: m.studentId ?? null,
      guardianId: m.guardianId ?? null,
    });
  }
  if (m.roleIds.length) {
    await tx
      .insert(membershipRole)
      .values(m.roleIds.map((roleId) => ({ schoolId: m.schoolId, membershipId: id, roleId })))
      .onConflictDoNothing();
  }
  return id;
}
