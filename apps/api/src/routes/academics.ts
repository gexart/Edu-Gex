import { Hono } from 'hono';
import { eq, and, asc } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/d1';
import {
  classSchema,
  sectionSchema,
  subjectSchema,
  classSubjectMappingSchema,
  classTeacherAssignmentSchema,
} from '@edugex/shared';
import {
  classes,
  sections,
  subjects,
  classSubjects,
} from '../db/schema.ts';
import { requireAuth, requirePermission } from '../middleware/auth.ts';
import { logAuditEvent } from '../middleware/audit.ts';
import { generateRandomHex } from '../auth/crypto.ts';

import type { AppEnv } from '../types.ts';

export const academicsRouter = new Hono<AppEnv>();

academicsRouter.use('*', requireAuth());

/**
 * GET /api/academics/classes
 */
academicsRouter.get('/classes', requirePermission('academic_structure', 'read'), async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);
  const items = await db
    .select()
    .from(classes)
    .where(eq(classes.schoolId, schoolId))
    .orderBy(asc(classes.displayOrder));
  return c.json(items);
});

/**
 * POST /api/academics/classes
 */
academicsRouter.post('/classes', requirePermission('academic_structure', 'create'), async (c) => {
  const schoolId = c.get('schoolId');
  const body = await c.req.json();
  const parseResult = classSchema.safeParse(body);
  if (!parseResult.success) return c.json({ error: 'Validation failed' }, 400);

  const db = drizzle(c.env.DB);
  const id = `cls_${Date.now()}_${generateRandomHex(3)}`;

  await db.insert(classes).values({
    id,
    schoolId,
    name: parseResult.data.name,
    stage: parseResult.data.stage,
    displayOrder: parseResult.data.displayOrder,
  });

  await logAuditEvent(c, {
    action: 'create_class',
    resource: 'classes',
    resourceId: id,
    newValues: parseResult.data,
  });

  return c.json({ success: true, id }, 201);
});

/**
 * GET /api/academics/sections
 */
academicsRouter.get('/sections', requirePermission('academic_structure', 'read'), async (c) => {
  const schoolId = c.get('schoolId');
  const classId = c.req.query('classId');
  const db = drizzle(c.env.DB);

  let query = db.select().from(sections).where(eq(sections.schoolId, schoolId));
  if (classId) {
    query = db.select().from(sections).where(and(eq(sections.schoolId, schoolId), eq(sections.classId, classId)));
  }

  const items = await query;
  return c.json(items);
});

/**
 * POST /api/academics/sections
 */
academicsRouter.post('/sections', requirePermission('academic_structure', 'create'), async (c) => {
  const schoolId = c.get('schoolId');
  const body = await c.req.json();
  const parseResult = sectionSchema.safeParse(body);
  if (!parseResult.success) return c.json({ error: 'Validation failed' }, 400);

  const db = drizzle(c.env.DB);
  const id = `sec_${Date.now()}_${generateRandomHex(3)}`;

  await db.insert(sections).values({
    id,
    schoolId,
    classId: parseResult.data.classId,
    name: parseResult.data.name,
    capacity: parseResult.data.capacity,
    classTeacherId: parseResult.data.classTeacherId ?? null,
    roomNumber: parseResult.data.roomNumber ?? null,
  });

  await logAuditEvent(c, {
    action: 'create_section',
    resource: 'sections',
    resourceId: id,
    newValues: parseResult.data,
  });

  return c.json({ success: true, id }, 201);
});

/**
 * GET /api/academics/subjects
 */
academicsRouter.get('/subjects', requirePermission('academic_structure', 'read'), async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);
  const items = await db.select().from(subjects).where(eq(subjects.schoolId, schoolId));
  return c.json(items);
});

/**
 * POST /api/academics/subjects
 */
academicsRouter.post('/subjects', requirePermission('academic_structure', 'create'), async (c) => {
  const schoolId = c.get('schoolId');
  const body = await c.req.json();
  const parseResult = subjectSchema.safeParse(body);
  if (!parseResult.success) return c.json({ error: 'Validation failed' }, 400);

  const db = drizzle(c.env.DB);
  const id = `sub_${Date.now()}_${generateRandomHex(3)}`;

  await db.insert(subjects).values({
    id,
    schoolId,
    name: parseResult.data.name,
    code: parseResult.data.code,
    type: parseResult.data.type,
    isElective: parseResult.data.isElective,
    description: parseResult.data.description ?? null,
  });

  await logAuditEvent(c, {
    action: 'create_subject',
    resource: 'subjects',
    resourceId: id,
    newValues: parseResult.data,
  });

  return c.json({ success: true, id }, 201);
});

/**
 * GET /api/academics/class-subjects
 */
academicsRouter.get('/class-subjects', requirePermission('academic_structure', 'read'), async (c) => {
  const schoolId = c.get('schoolId');
  const classId = c.req.query('classId');
  const db = drizzle(c.env.DB);

  let query = db.select().from(classSubjects).where(eq(classSubjects.schoolId, schoolId));
  if (classId) {
    query = db.select().from(classSubjects).where(and(eq(classSubjects.schoolId, schoolId), eq(classSubjects.classId, classId)));
  }

  const items = await query;
  return c.json(items);
});

/**
 * POST /api/academics/class-subjects
 */
academicsRouter.post('/class-subjects', requirePermission('academic_structure', 'create'), async (c) => {
  const schoolId = c.get('schoolId');
  const body = await c.req.json();
  const parseResult = classSubjectMappingSchema.safeParse(body);
  if (!parseResult.success) return c.json({ error: 'Validation failed' }, 400);

  const db = drizzle(c.env.DB);
  const id = `cs_${Date.now()}_${generateRandomHex(3)}`;

  await db.insert(classSubjects).values({
    id,
    schoolId,
    classId: parseResult.data.classId,
    subjectId: parseResult.data.subjectId,
    teacherId: parseResult.data.teacherId ?? null,
    isElective: parseResult.data.isElective,
    periodsPerWeek: parseResult.data.periodsPerWeek,
  });

  return c.json({ success: true, id }, 201);
});

/**
 * POST /api/academics/assign-class-teacher
 */
academicsRouter.post('/assign-class-teacher', requirePermission('academic_structure', 'update'), async (c) => {
  const schoolId = c.get('schoolId');
  const body = await c.req.json();
  const parseResult = classTeacherAssignmentSchema.safeParse(body);
  if (!parseResult.success) return c.json({ error: 'Validation failed' }, 400);

  const db = drizzle(c.env.DB);
  await db
    .update(sections)
    .set({ classTeacherId: parseResult.data.teacherId })
    .where(and(eq(sections.schoolId, schoolId), eq(sections.id, parseResult.data.sectionId)));

  await logAuditEvent(c, {
    action: 'assign_class_teacher',
    resource: 'sections',
    resourceId: parseResult.data.sectionId,
    newValues: { classTeacherId: parseResult.data.teacherId },
  });

  return c.json({ success: true, message: 'Class teacher assigned' });
});