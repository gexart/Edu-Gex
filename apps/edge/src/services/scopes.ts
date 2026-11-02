import { schema } from '@edugex/db';
import { and, eq, inArray, sql } from 'drizzle-orm';
import type { Context } from 'hono';
import { registerScopeLoader } from '../middleware/context';
import type { AppEnv } from '../types';

/**
 * Scope data for section/children/self permissions:
 *  - teachers: sections where they teach a subject this year (section_subject)
 *  - guardians: their linked students
 */
registerScopeLoader(async (tx, m) => {
  if (!m.staffId) return {};
  const rows = await tx
    .selectDistinct({ id: schema.sectionSubject.sectionId })
    .from(schema.sectionSubject)
    .innerJoin(
      schema.academicYear,
      eq(schema.academicYear.id, schema.sectionSubject.academicYearId),
    )
    .where(
      and(eq(schema.sectionSubject.staffId, m.staffId), eq(schema.academicYear.isCurrent, true)),
    );
  return { sectionIds: rows.map((r) => r.id) };
});

registerScopeLoader(async (tx, m) => {
  if (!m.guardianId) return {};
  const rows = await tx
    .select({ id: schema.studentGuardian.studentId })
    .from(schema.studentGuardian)
    .innerJoin(schema.student, eq(schema.student.id, schema.studentGuardian.studentId))
    .where(
      and(
        eq(schema.studentGuardian.guardianId, m.guardianId),
        sql`${schema.student.deletedAt} is null`,
      ),
    );
  return { childStudentIds: rows.map((r) => r.id) };
});

const NONE = '00000000-0000-0000-0000-000000000000';

/**
 * Students visible to the member for a permission scope. Returns 'all' for school/branch scope,
 * otherwise a list of student ids (section scope needs the caller to join enrolment instead).
 */
export function studentScope(
  c: Context<AppEnv>,
  scope: string,
): { kind: 'all' } | { kind: 'sections'; ids: string[] } | { kind: 'students'; ids: string[] } {
  const m = c.get('member')!;
  if (scope === 'school' || scope === 'branch' || scope === 'platform') return { kind: 'all' };
  if (scope === 'section')
    return { kind: 'sections', ids: m.sectionIds.length ? m.sectionIds : [NONE] };
  if (scope === 'children')
    return { kind: 'students', ids: m.childStudentIds.length ? m.childStudentIds : [NONE] };
  return { kind: 'students', ids: m.studentId ? [m.studentId] : [NONE] };
}

/** SQL filter on a student id column for the member's scope (section scope via enrolment). */
export function studentIdFilter(
  c: Context<AppEnv>,
  scope: string,
  studentCol: Parameters<typeof eq>[0],
  sectionCol?: Parameters<typeof eq>[0],
) {
  const s = studentScope(c, scope);
  if (s.kind === 'all') return undefined;
  if (s.kind === 'students') return inArray(studentCol, s.ids);
  if (!sectionCol) throw new Error('section scope requires a section column');
  return inArray(sectionCol, s.ids);
}
