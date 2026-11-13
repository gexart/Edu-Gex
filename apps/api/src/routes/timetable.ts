import { Hono } from 'hono';
import { eq, and, asc } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/d1';
import {
  PeriodSchema,
  TimetableEntrySchema,
  checkTimetableClash,
} from '@edugex/shared';
import {
  periods,
  timetableEntries,
  teacherSubstitutions,
  subjects,
  staff,
  classes,
  sections,
} from '../db/schema.ts';
import { requireAuth, requirePermission } from '../middleware/auth.ts';
import { logAuditEvent } from '../middleware/audit.ts';
import { generateRandomHex } from '../auth/crypto.ts';
import type { AppEnv } from '../types.ts';

export const timetableRouter = new Hono<AppEnv>();

timetableRouter.use('*', requireAuth());

/**
 * GET /api/timetable/periods
 */
timetableRouter.get('/periods', requirePermission('timetable', 'read'), async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);
  const items = await db
    .select()
    .from(periods)
    .where(eq(periods.schoolId, schoolId))
    .orderBy(asc(periods.periodNumber));
  return c.json(items);
});

/**
 * POST /api/timetable/periods
 */
timetableRouter.post('/periods', requirePermission('timetable', 'update'), async (c) => {
  const schoolId = c.get('schoolId');
  const body = await c.req.json();
  const parsed = PeriodSchema.safeParse(body);

  if (!parsed.success) {
    return c.json({ error: 'Validation failed', details: parsed.error.issues }, 400);
  }

  const db = drizzle(c.env.DB);
  const id = parsed.data.id || `prd_${Date.now()}_${generateRandomHex(3)}`;

  if (parsed.data.id) {
    await db
      .update(periods)
      .set({
        name: parsed.data.name,
        periodNumber: parsed.data.periodNumber,
        startTime: parsed.data.startTime,
        endTime: parsed.data.endTime,
        isBreak: parsed.data.isBreak,
      })
      .where(and(eq(periods.schoolId, schoolId), eq(periods.id, parsed.data.id)));
  } else {
    await db.insert(periods).values({
      id,
      schoolId,
      name: parsed.data.name,
      periodNumber: parsed.data.periodNumber,
      startTime: parsed.data.startTime,
      endTime: parsed.data.endTime,
      isBreak: parsed.data.isBreak,
    });
  }

  await logAuditEvent(c, {
    action: 'save_period',
    resource: 'timetable',
    resourceId: id,
    newValues: parsed.data,
  });

  return c.json({ success: true, id }, 201);
});

/**
 * GET /api/timetable/class/:classId/:sectionId
 * Weekly timetable grid for a specific class section
 */
timetableRouter.get('/class/:classId/:sectionId', requirePermission('timetable', 'read'), async (c) => {
  const schoolId = c.get('schoolId');
  const classId = c.req.param('classId');
  const sectionId = c.req.param('sectionId');
  const db = drizzle(c.env.DB);

  const entries = await db
    .select({
      id: timetableEntries.id,
      academicYearId: timetableEntries.academicYearId,
      classId: timetableEntries.classId,
      sectionId: timetableEntries.sectionId,
      dayOfWeek: timetableEntries.dayOfWeek,
      periodId: timetableEntries.periodId,
      subjectId: timetableEntries.subjectId,
      teacherId: timetableEntries.teacherId,
      roomNumber: timetableEntries.roomNumber,
      subjectName: subjects.name,
      subjectCode: subjects.code,
      teacherFirstName: staff.firstName,
      teacherLastName: staff.lastName,
    })
    .from(timetableEntries)
    .innerJoin(subjects, eq(timetableEntries.subjectId, subjects.id))
    .innerJoin(staff, eq(timetableEntries.teacherId, staff.id))
    .where(
      and(
        eq(timetableEntries.schoolId, schoolId),
        eq(timetableEntries.classId, classId),
        eq(timetableEntries.sectionId, sectionId)
      )
    );

  return c.json(entries);
});

/**
 * GET /api/timetable/teacher/:teacherId
 * Weekly timetable for a teacher
 */
timetableRouter.get('/teacher/:teacherId', requirePermission('timetable', 'read'), async (c) => {
  const schoolId = c.get('schoolId');
  const teacherId = c.req.param('teacherId');
  const db = drizzle(c.env.DB);

  const entries = await db
    .select({
      id: timetableEntries.id,
      academicYearId: timetableEntries.academicYearId,
      classId: timetableEntries.classId,
      sectionId: timetableEntries.sectionId,
      dayOfWeek: timetableEntries.dayOfWeek,
      periodId: timetableEntries.periodId,
      subjectId: timetableEntries.subjectId,
      teacherId: timetableEntries.teacherId,
      roomNumber: timetableEntries.roomNumber,
      className: classes.name,
      sectionName: sections.name,
      subjectName: subjects.name,
      subjectCode: subjects.code,
    })
    .from(timetableEntries)
    .innerJoin(classes, eq(timetableEntries.classId, classes.id))
    .innerJoin(sections, eq(timetableEntries.sectionId, sections.id))
    .innerJoin(subjects, eq(timetableEntries.subjectId, subjects.id))
    .where(
      and(
        eq(timetableEntries.schoolId, schoolId),
        eq(timetableEntries.teacherId, teacherId)
      )
    );

  return c.json(entries);
});

/**
 * POST /api/timetable/entry
 * Add or update timetable entry with full clash detection
 */
timetableRouter.post('/entry', requirePermission('timetable', 'update'), async (c) => {
  const schoolId = c.get('schoolId');
  const body = await c.req.json();
  const parsed = TimetableEntrySchema.safeParse(body);

  if (!parsed.success) {
    return c.json({ error: 'Validation failed', details: parsed.error.issues }, 400);
  }

  const db = drizzle(c.env.DB);

  // Fetch all existing entries in this school for clash detection
  const existingEntries = await db
    .select({
      id: timetableEntries.id,
      dayOfWeek: timetableEntries.dayOfWeek,
      periodId: timetableEntries.periodId,
      teacherId: timetableEntries.teacherId,
      roomNumber: timetableEntries.roomNumber,
      classId: timetableEntries.classId,
      sectionId: timetableEntries.sectionId,
    })
    .from(timetableEntries)
    .where(eq(timetableEntries.schoolId, schoolId));

  // Run clash check
  const clash = checkTimetableClash(existingEntries, {
    id: parsed.data.id,
    dayOfWeek: parsed.data.dayOfWeek,
    periodId: parsed.data.periodId,
    teacherId: parsed.data.teacherId,
    roomNumber: parsed.data.roomNumber,
    classId: parsed.data.classId,
    sectionId: parsed.data.sectionId,
  });

  if (clash.hasClash) {
    return c.json({ error: 'Timetable Clash Detected', clash }, 409);
  }

  const id = parsed.data.id || `tte_${Date.now()}_${generateRandomHex(3)}`;

  if (parsed.data.id) {
    await db
      .update(timetableEntries)
      .set({
        academicYearId: parsed.data.academicYearId,
        classId: parsed.data.classId,
        sectionId: parsed.data.sectionId,
        dayOfWeek: parsed.data.dayOfWeek,
        periodId: parsed.data.periodId,
        subjectId: parsed.data.subjectId,
        teacherId: parsed.data.teacherId,
        roomNumber: parsed.data.roomNumber ?? null,
      })
      .where(and(eq(timetableEntries.schoolId, schoolId), eq(timetableEntries.id, parsed.data.id)));
  } else {
    await db.insert(timetableEntries).values({
      id,
      schoolId,
      academicYearId: parsed.data.academicYearId,
      classId: parsed.data.classId,
      sectionId: parsed.data.sectionId,
      dayOfWeek: parsed.data.dayOfWeek,
      periodId: parsed.data.periodId,
      subjectId: parsed.data.subjectId,
      teacherId: parsed.data.teacherId,
      roomNumber: parsed.data.roomNumber ?? null,
    });
  }

  await logAuditEvent(c, {
    action: 'save_timetable_entry',
    resource: 'timetable',
    resourceId: id,
    newValues: parsed.data,
  });

  return c.json({ success: true, id }, 201);
});

/**
 * DELETE /api/timetable/entry/:id
 */
timetableRouter.delete('/entry/:id', requirePermission('timetable', 'update'), async (c) => {
  const schoolId = c.get('schoolId');
  const id = c.req.param('id');
  const db = drizzle(c.env.DB);

  await db
    .delete(timetableEntries)
    .where(and(eq(timetableEntries.schoolId, schoolId), eq(timetableEntries.id, id)));

  await logAuditEvent(c, {
    action: 'delete_timetable_entry',
    resource: 'timetable',
    resourceId: id,
  });

  return c.json({ success: true });
});

/**
 * GET /api/timetable/substitutions
 */
timetableRouter.get('/substitutions', requirePermission('timetable', 'read'), async (c) => {
  const schoolId = c.get('schoolId');
  const date = c.req.query('date') || new Date().toISOString().split('T')[0]!;
  const db = drizzle(c.env.DB);

  const subs = await db
    .select()
    .from(teacherSubstitutions)
    .where(and(eq(teacherSubstitutions.schoolId, schoolId), eq(teacherSubstitutions.date, date)));

  return c.json(subs);
});

/**
 * POST /api/timetable/substitutions
 */
timetableRouter.post('/substitutions', requirePermission('timetable', 'update'), async (c) => {
  const schoolId = c.get('schoolId');
  const body = await c.req.json();
  const db = drizzle(c.env.DB);

  const id = `sub_${Date.now()}_${generateRandomHex(3)}`;
  await db.insert(teacherSubstitutions).values({
    id,
    schoolId,
    date: body.date,
    timetableEntryId: body.timetableEntryId,
    originalTeacherId: body.originalTeacherId,
    substituteTeacherId: body.substituteTeacherId,
    status: 'assigned',
    remarks: body.remarks ?? null,
    createdAt: new Date().toISOString(),
  });

  await logAuditEvent(c, {
    action: 'assign_teacher_substitution',
    resource: 'timetable',
    resourceId: id,
    newValues: body,
  });

  return c.json({ success: true, id }, 201);
});
