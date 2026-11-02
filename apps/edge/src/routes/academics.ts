import { currentYear, newId, schema, withTenant } from '@edugex/db';
import { and, eq, inArray, sql } from 'drizzle-orm';
import { Hono } from 'hono';
import { z } from 'zod';
import { audit } from '../lib/audit';
import { invalidate, scopes } from '../lib/cache';
import { badRequest, notFound } from '../lib/errors';
import { requireMember, requirePerm, tenantCtx } from '../middleware/context';
import type { AppEnv } from '../types';

/** Class–subject–teacher mapping and workload (T2.5). */
export const academicsRoutes = new Hono<AppEnv>();
academicsRoutes.use('*', requireMember);

const SS = schema.sectionSubject;

/** Mapping for one section (or all sections of a class) in the current year. */
academicsRoutes.get('/mapping', requirePerm('academics.view'), async (c) => {
  const p = z
    .object({ sectionId: z.uuid().optional(), classId: z.uuid().optional() })
    .parse(c.req.query());
  const rows = await withTenant(
    c.get('deps').db,
    tenantCtx(c),
    async (tx) => {
      const year = await currentYear(tx);
      return tx
        .select({
          id: SS.id,
          sectionId: SS.sectionId,
          sectionName: schema.section.name,
          classId: schema.section.classId,
          className: schema.klass.name,
          subjectId: SS.subjectId,
          subjectName: schema.subject.name,
          subjectCode: schema.subject.code,
          staffId: SS.staffId,
          teacher: sql<
            string | null
          >`${schema.staff.firstName} || coalesce(' ' || ${schema.staff.lastName}, '')`,
          periodsPerWeek: SS.periodsPerWeek,
          isOptional: SS.isOptional,
        })
        .from(SS)
        .innerJoin(schema.section, eq(schema.section.id, SS.sectionId))
        .innerJoin(schema.klass, eq(schema.klass.id, schema.section.classId))
        .innerJoin(schema.subject, eq(schema.subject.id, SS.subjectId))
        .leftJoin(schema.staff, eq(schema.staff.id, SS.staffId))
        .where(
          and(
            eq(SS.academicYearId, year.id),
            p.sectionId ? eq(SS.sectionId, p.sectionId) : undefined,
            p.classId ? eq(schema.section.classId, p.classId) : undefined,
          ),
        )
        .orderBy(schema.klass.sort, schema.section.name, schema.subject.code);
    },
    { readOnly: true },
  );
  return c.json({ items: rows });
});

const mappingIn = z.object({
  sectionIds: z.array(z.uuid()).min(1).max(50),
  subjectId: z.uuid(),
  staffId: z.uuid().nullable().optional(),
  periodsPerWeek: z.number().int().min(0).max(60).default(5),
  isOptional: z.boolean().default(false),
});

/** Assign a subject (and optionally a teacher) to one or many sections at once (upsert). */
academicsRoutes.put('/mapping', requirePerm('academics.manage', 'school'), async (c) => {
  const b = mappingIn.parse(await c.req.json());
  const n = await withTenant(c.get('deps').db, tenantCtx(c), async (tx) => {
    const year = await currentYear(tx);
    const secs = await tx
      .select({ id: schema.section.id, yearId: schema.section.academicYearId })
      .from(schema.section)
      .where(inArray(schema.section.id, b.sectionIds));
    if (secs.length !== b.sectionIds.length || secs.some((s) => s.yearId !== year.id))
      throw badRequest('All sections must exist in the current academic year');
    if (b.staffId) {
      const t = (
        await tx
          .select({ id: schema.staff.id, type: schema.staff.staffType })
          .from(schema.staff)
          .where(eq(schema.staff.id, b.staffId))
          .limit(1)
      )[0];
      if (!t) throw badRequest('Teacher not found');
    }
    for (const sectionId of b.sectionIds) {
      await tx
        .insert(SS)
        .values({
          id: newId(),
          schoolId: tx.ctx.schoolId,
          academicYearId: year.id,
          sectionId,
          subjectId: b.subjectId,
          staffId: b.staffId ?? null,
          periodsPerWeek: b.periodsPerWeek,
          isOptional: b.isOptional,
        })
        .onConflictDoUpdate({
          target: [SS.schoolId, SS.sectionId, SS.subjectId],
          set: {
            staffId: b.staffId ?? null,
            periodsPerWeek: b.periodsPerWeek,
            isOptional: b.isOptional,
            updatedAt: new Date(),
          },
        });
    }
    await audit(tx, c, { action: 'map_subject', entity: 'section_subject', after: b });
    return b.sectionIds.length;
  });
  // Teacher section scope depends on this mapping.
  await invalidate(c.get('deps').kv, scopes.perms(tenantCtx(c).schoolId));
  return c.json({ updated: n });
});

academicsRoutes.delete('/mapping/:id', requirePerm('academics.manage', 'school'), async (c) => {
  const id = z.uuid().parse(c.req.param('id'));
  await withTenant(c.get('deps').db, tenantCtx(c), async (tx) => {
    const r = await tx.delete(SS).where(eq(SS.id, id)).returning();
    if (!r.length) throw notFound('Mapping');
    await audit(tx, c, { action: 'delete', entity: 'section_subject', entityId: id, before: r[0] });
  });
  await invalidate(c.get('deps').kv, scopes.perms(tenantCtx(c).schoolId));
  return c.body(null, 204);
});

/** Teacher workload: periods per week per teacher this year, with unassigned subjects. */
academicsRoutes.get('/workload', requirePerm('academics.view', 'school'), async (c) => {
  const out = await withTenant(
    c.get('deps').db,
    tenantCtx(c),
    async (tx) => {
      const year = await currentYear(tx);
      const load = await tx
        .select({
          staffId: schema.staff.id,
          name: sql<string>`${schema.staff.firstName} || coalesce(' ' || ${schema.staff.lastName}, '')`,
          department: schema.staff.department,
          sections: sql<number>`count(distinct ${SS.sectionId})::int`,
          subjects: sql<number>`count(distinct ${SS.subjectId})::int`,
          periods: sql<number>`coalesce(sum(${SS.periodsPerWeek}), 0)::int`,
        })
        .from(schema.staff)
        .leftJoin(SS, and(eq(SS.staffId, schema.staff.id), eq(SS.academicYearId, year.id)))
        .where(
          and(
            eq(schema.staff.staffType, 'teaching'),
            eq(schema.staff.status, 'active'),
            sql`${schema.staff.deletedAt} is null`,
          ),
        )
        .groupBy(schema.staff.id)
        .orderBy(sql`coalesce(sum(${SS.periodsPerWeek}), 0) desc`);
      const unassigned = await tx
        .select({ n: sql<number>`count(*)::int` })
        .from(SS)
        .where(and(eq(SS.academicYearId, year.id), sql`${SS.staffId} is null`));
      return { load, unassigned: unassigned[0]?.n ?? 0 };
    },
    { readOnly: true },
  );
  const maxPeriods = Number(c.req.query('max') ?? 36);
  return c.json({
    ...out,
    maxPeriods,
    overloaded: out.load.filter((l) => l.periods > maxPeriods).map((l) => l.staffId),
  });
});

/** Elective choices for an enrolment. */
academicsRoutes.put(
  '/electives/:enrolmentId',
  requirePerm('students.update', 'school'),
  async (c) => {
    const enrolmentId = z.uuid().parse(c.req.param('enrolmentId'));
    const b = z.object({ subjectIds: z.array(z.uuid()).max(10) }).parse(await c.req.json());
    await withTenant(c.get('deps').db, tenantCtx(c), async (tx) => {
      await tx
        .delete(schema.studentSubject)
        .where(eq(schema.studentSubject.enrolmentId, enrolmentId));
      if (b.subjectIds.length)
        await tx
          .insert(schema.studentSubject)
          .values(
            b.subjectIds.map((subjectId) => ({
              schoolId: tx.ctx.schoolId,
              enrolmentId,
              subjectId,
            })),
          );
      await audit(tx, c, {
        action: 'set_electives',
        entity: 'enrolment',
        entityId: enrolmentId,
        after: b.subjectIds,
      });
    });
    return c.json({ ok: true });
  },
);
