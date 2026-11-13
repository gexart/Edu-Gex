import { Hono } from 'hono';
import { eq, and, desc } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/d1';
import { StudentConductCreateSchema } from '@edugex/shared';
import { studentConductLogs, students, staff } from '../db/schema.ts';
import { requireAuth, requirePermission } from '../middleware/auth.ts';
import { logAuditEvent } from '../middleware/audit.ts';
import { generateRandomHex } from '../auth/crypto.ts';
import type { AppEnv } from '../types.ts';

export const wellbeingRouter = new Hono<AppEnv>();

wellbeingRouter.use('*', requireAuth());

/**
 * GET /api/wellbeing/conduct
 */
wellbeingRouter.get('/conduct', requirePermission('wellbeing', 'read'), async (c) => {
  const schoolId = c.get('schoolId');
  const studentId = c.req.query('studentId');
  const type = c.req.query('type');
  const db = drizzle(c.env.DB);

  const conditions = [eq(studentConductLogs.schoolId, schoolId)];
  if (studentId) conditions.push(eq(studentConductLogs.studentId, studentId));
  if (type) conditions.push(eq(studentConductLogs.type, type));

  const items = await db
    .select({
      id: studentConductLogs.id,
      studentId: studentConductLogs.studentId,
      type: studentConductLogs.type,
      title: studentConductLogs.title,
      description: studentConductLogs.description,
      severityOrLevel: studentConductLogs.severityOrLevel,
      actionTaken: studentConductLogs.actionTaken,
      date: studentConductLogs.date,
      studentFirstName: students.firstName,
      studentLastName: students.lastName,
      admissionNo: students.admissionNo,
      rollNo: students.rollNo,
      staffFirstName: staff.firstName,
      staffLastName: staff.lastName,
    })
    .from(studentConductLogs)
    .innerJoin(students, eq(studentConductLogs.studentId, students.id))
    .innerJoin(staff, eq(studentConductLogs.recordedByStaffId, staff.id))
    .where(and(...conditions))
    .orderBy(desc(studentConductLogs.date));

  return c.json(items);
});

/**
 * POST /api/wellbeing/conduct
 */
wellbeingRouter.post('/conduct', requirePermission('wellbeing', 'update'), async (c) => {
  const schoolId = c.get('schoolId');
  const session = c.get('session');
  const body = await c.req.json();
  const parsed = StudentConductCreateSchema.safeParse(body);

  if (!parsed.success) {
    return c.json({ error: 'Validation failed', details: parsed.error.issues }, 400);
  }

  const db = drizzle(c.env.DB);
  const staffMember = await db
    .select({ id: staff.id })
    .from(staff)
    .where(and(eq(staff.schoolId, schoolId), eq(staff.userId, session.userId)))
    .get();

  const id = `cnd_${Date.now()}_${generateRandomHex(3)}`;

  await db.insert(studentConductLogs).values({
    id,
    schoolId,
    studentId: parsed.data.studentId,
    type: parsed.data.type,
    title: parsed.data.title,
    description: parsed.data.description,
    severityOrLevel: parsed.data.severityOrLevel,
    actionTaken: parsed.data.actionTaken ?? null,
    date: parsed.data.date,
    recordedByStaffId: staffMember?.id || session.userId,
    createdAt: new Date().toISOString(),
  });

  await logAuditEvent(c, {
    action: 'log_student_conduct',
    resource: 'wellbeing',
    resourceId: id,
    newValues: parsed.data,
  });

  return c.json({ success: true, id }, 201);
});
