import { Hono } from 'hono';
import { eq, and, desc, asc } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/d1';
import {
  SyllabusTopicCreateSchema,
  HomeworkCreateSchema,
  HomeworkSubmissionSchema,
  HomeworkEvaluationSchema,
  StudyMaterialCreateSchema,
} from '@edugex/shared';
import {
  syllabusTopics,
  homework,
  homeworkSubmissions,
  studyMaterials,
  classes,
  sections,
  subjects,
  staff,
  students,
} from '../db/schema.ts';
import { requireAuth, requirePermission } from '../middleware/auth.ts';
import { logAuditEvent } from '../middleware/audit.ts';
import { generateRandomHex } from '../auth/crypto.ts';
import type { AppEnv } from '../types.ts';

export const learningRouter = new Hono<AppEnv>();

learningRouter.use('*', requireAuth());

/**
 * GET /api/learning/syllabus
 */
learningRouter.get('/syllabus', requirePermission('learning', 'read'), async (c) => {
  const schoolId = c.get('schoolId');
  const classId = c.req.query('classId');
  const subjectId = c.req.query('subjectId');
  const db = drizzle(c.env.DB);

  const whereConditions = [eq(syllabusTopics.schoolId, schoolId)];
  if (classId) whereConditions.push(eq(syllabusTopics.classId, classId));
  if (subjectId) whereConditions.push(eq(syllabusTopics.subjectId, subjectId));

  const items = await db
    .select({
      id: syllabusTopics.id,
      classId: syllabusTopics.classId,
      subjectId: syllabusTopics.subjectId,
      chapterNumber: syllabusTopics.chapterNumber,
      chapterTitle: syllabusTopics.chapterTitle,
      topicTitle: syllabusTopics.topicTitle,
      plannedClasses: syllabusTopics.plannedClasses,
      isCompleted: syllabusTopics.isCompleted,
      completedAt: syllabusTopics.completedAt,
      remarks: syllabusTopics.remarks,
      className: classes.name,
      subjectName: subjects.name,
    })
    .from(syllabusTopics)
    .innerJoin(classes, eq(syllabusTopics.classId, classes.id))
    .innerJoin(subjects, eq(syllabusTopics.subjectId, subjects.id))
    .where(and(...whereConditions))
    .orderBy(asc(syllabusTopics.chapterNumber));

  return c.json(items);
});

/**
 * POST /api/learning/syllabus
 */
learningRouter.post('/syllabus', requirePermission('learning', 'update'), async (c) => {
  const schoolId = c.get('schoolId');
  const body = await c.req.json();
  const parsed = SyllabusTopicCreateSchema.safeParse(body);

  if (!parsed.success) {
    return c.json({ error: 'Validation failed', details: parsed.error.issues }, 400);
  }

  const db = drizzle(c.env.DB);
  const id = `syl_${Date.now()}_${generateRandomHex(3)}`;

  await db.insert(syllabusTopics).values({
    id,
    schoolId,
    classId: parsed.data.classId,
    subjectId: parsed.data.subjectId,
    chapterNumber: parsed.data.chapterNumber,
    chapterTitle: parsed.data.chapterTitle,
    topicTitle: parsed.data.topicTitle,
    plannedClasses: parsed.data.plannedClasses,
    isCompleted: false,
    remarks: parsed.data.remarks ?? null,
  });

  await logAuditEvent(c, {
    action: 'create_syllabus_topic',
    resource: 'learning',
    resourceId: id,
    newValues: parsed.data,
  });

  return c.json({ success: true, id }, 201);
});

/**
 * PUT /api/learning/syllabus/:id/toggle
 */
learningRouter.put('/syllabus/:id/toggle', requirePermission('learning', 'update'), async (c) => {
  const schoolId = c.get('schoolId');
  const id = c.req.param('id');
  const db = drizzle(c.env.DB);

  const existing = await db
    .select()
    .from(syllabusTopics)
    .where(and(eq(syllabusTopics.schoolId, schoolId), eq(syllabusTopics.id, id)))
    .get();

  if (!existing) return c.json({ error: 'Topic not found' }, 404);

  const nextStatus = !existing.isCompleted;
  await db
    .update(syllabusTopics)
    .set({
      isCompleted: nextStatus,
      completedAt: nextStatus ? new Date().toISOString() : null,
    })
    .where(eq(syllabusTopics.id, id));

  await logAuditEvent(c, {
    action: 'toggle_syllabus_topic',
    resource: 'learning',
    resourceId: id,
    newValues: { isCompleted: nextStatus },
  });

  return c.json({ success: true, isCompleted: nextStatus });
});

/**
 * GET /api/learning/homework
 */
learningRouter.get('/homework', requirePermission('learning', 'read'), async (c) => {
  const schoolId = c.get('schoolId');
  const classId = c.req.query('classId');
  const sectionId = c.req.query('sectionId');
  const db = drizzle(c.env.DB);

  const conditions = [eq(homework.schoolId, schoolId)];
  if (classId) conditions.push(eq(homework.classId, classId));
  if (sectionId) conditions.push(eq(homework.sectionId, sectionId));

  const items = await db
    .select({
      id: homework.id,
      title: homework.title,
      description: homework.description,
      attachmentUrl: homework.attachmentUrl,
      assignedDate: homework.assignedDate,
      dueDate: homework.dueDate,
      maxScore: homework.maxScore,
      className: classes.name,
      sectionName: sections.name,
      subjectName: subjects.name,
      teacherFirstName: staff.firstName,
      teacherLastName: staff.lastName,
    })
    .from(homework)
    .innerJoin(classes, eq(homework.classId, classes.id))
    .innerJoin(sections, eq(homework.sectionId, sections.id))
    .innerJoin(subjects, eq(homework.subjectId, subjects.id))
    .innerJoin(staff, eq(homework.teacherId, staff.id))
    .where(and(...conditions))
    .orderBy(desc(homework.assignedDate));

  return c.json(items);
});

/**
 * POST /api/learning/homework
 */
learningRouter.post('/homework', requirePermission('learning', 'update'), async (c) => {
  const schoolId = c.get('schoolId');
  const session = c.get('session');
  const body = await c.req.json();
  const db = drizzle(c.env.DB);

  const staffMember = await db
    .select({ id: staff.id })
    .from(staff)
    .where(and(eq(staff.schoolId, schoolId), eq(staff.userId, session.userId)))
    .get();

  const parsed = HomeworkCreateSchema.safeParse({
    ...body,
    teacherId: staffMember?.id || session.userId,
  });

  if (!parsed.success) {
    return c.json({ error: 'Validation failed', details: parsed.error.issues }, 400);
  }

  const id = `hw_${Date.now()}_${generateRandomHex(3)}`;
  await db.insert(homework).values({
    id,
    schoolId,
    classId: parsed.data.classId,
    sectionId: parsed.data.sectionId,
    subjectId: parsed.data.subjectId,
    teacherId: staffMember?.id || session.userId,
    title: parsed.data.title,
    description: parsed.data.description,
    attachmentUrl: parsed.data.attachmentUrl ?? null,
    assignedDate: parsed.data.assignedDate,
    dueDate: parsed.data.dueDate,
    maxScore: parsed.data.maxScore,
    createdAt: new Date().toISOString(),
  });

  await logAuditEvent(c, {
    action: 'create_homework',
    resource: 'learning',
    resourceId: id,
    newValues: parsed.data,
  });

  return c.json({ success: true, id }, 201);
});

/**
 * GET /api/learning/homework/:id/submissions
 */
learningRouter.get('/homework/:id/submissions', requirePermission('learning', 'read'), async (c) => {
  const schoolId = c.get('schoolId');
  const homeworkId = c.req.param('id');
  const db = drizzle(c.env.DB);

  const subs = await db
    .select({
      id: homeworkSubmissions.id,
      studentId: homeworkSubmissions.studentId,
      submissionText: homeworkSubmissions.submissionText,
      attachmentUrl: homeworkSubmissions.attachmentUrl,
      submittedAt: homeworkSubmissions.submittedAt,
      status: homeworkSubmissions.status,
      score: homeworkSubmissions.score,
      feedback: homeworkSubmissions.feedback,
      studentFirstName: students.firstName,
      studentLastName: students.lastName,
      rollNo: students.rollNo,
      admissionNo: students.admissionNo,
    })
    .from(homeworkSubmissions)
    .innerJoin(students, eq(homeworkSubmissions.studentId, students.id))
    .where(and(eq(homeworkSubmissions.schoolId, schoolId), eq(homeworkSubmissions.homeworkId, homeworkId)));

  return c.json(subs);
});

/**
 * POST /api/learning/homework/:id/submit
 * Student submits homework
 */
learningRouter.post('/homework/:id/submit', async (c) => {
  const schoolId = c.get('schoolId');
  const session = c.get('session');
  const homeworkId = c.req.param('id');
  const body = await c.req.json();
  const parsed = HomeworkSubmissionSchema.safeParse(body);

  if (!parsed.success) {
    return c.json({ error: 'Validation failed' }, 400);
  }

  const db = drizzle(c.env.DB);

  const student = await db
    .select({ id: students.id })
    .from(students)
    .where(and(eq(students.schoolId, schoolId), eq(students.userId, session.userId)))
    .get();

  const studentId = student?.id || body.studentId;
  if (!studentId) return c.json({ error: 'Student record not found' }, 404);

  const existing = await db
    .select({ id: homeworkSubmissions.id })
    .from(homeworkSubmissions)
    .where(
      and(
        eq(homeworkSubmissions.schoolId, schoolId),
        eq(homeworkSubmissions.homeworkId, homeworkId),
        eq(homeworkSubmissions.studentId, studentId)
      )
    )
    .get();

  const now = new Date().toISOString();
  if (existing) {
    await db
      .update(homeworkSubmissions)
      .set({
        submissionText: parsed.data.submissionText ?? null,
        attachmentUrl: parsed.data.attachmentUrl ?? null,
        submittedAt: now,
      })
      .where(eq(homeworkSubmissions.id, existing.id));
  } else {
    const id = `sub_${Date.now()}_${generateRandomHex(3)}`;
    await db.insert(homeworkSubmissions).values({
      id,
      schoolId,
      homeworkId,
      studentId,
      submissionText: parsed.data.submissionText ?? null,
      attachmentUrl: parsed.data.attachmentUrl ?? null,
      submittedAt: now,
      status: 'submitted',
    });
  }

  return c.json({ success: true });
});

/**
 * POST /api/learning/homework/submissions/:id/grade
 */
learningRouter.post('/homework/submissions/:id/grade', requirePermission('learning', 'update'), async (c) => {
  const schoolId = c.get('schoolId');
  const session = c.get('session');
  const id = c.req.param('id');
  const body = await c.req.json();
  const parsed = HomeworkEvaluationSchema.safeParse(body);

  if (!parsed.success) {
    return c.json({ error: 'Validation failed' }, 400);
  }

  const db = drizzle(c.env.DB);
  const now = new Date().toISOString();

  await db
    .update(homeworkSubmissions)
    .set({
      score: parsed.data.score,
      feedback: parsed.data.feedback ?? null,
      status: 'evaluated',
      evaluatedByStaffId: session.userId,
      evaluatedAt: now,
    })
    .where(and(eq(homeworkSubmissions.schoolId, schoolId), eq(homeworkSubmissions.id, id)));

  return c.json({ success: true });
});

/**
 * GET /api/learning/materials
 */
learningRouter.get('/materials', requirePermission('learning', 'read'), async (c) => {
  const schoolId = c.get('schoolId');
  const classId = c.req.query('classId');
  const subjectId = c.req.query('subjectId');
  const db = drizzle(c.env.DB);

  const conditions = [eq(studyMaterials.schoolId, schoolId)];
  if (classId) conditions.push(eq(studyMaterials.classId, classId));
  if (subjectId) conditions.push(eq(studyMaterials.subjectId, subjectId));

  const items = await db
    .select({
      id: studyMaterials.id,
      title: studyMaterials.title,
      description: studyMaterials.description,
      fileUrl: studyMaterials.fileUrl,
      fileType: studyMaterials.fileType,
      createdAt: studyMaterials.createdAt,
      className: classes.name,
      subjectName: subjects.name,
    })
    .from(studyMaterials)
    .innerJoin(classes, eq(studyMaterials.classId, classes.id))
    .innerJoin(subjects, eq(studyMaterials.subjectId, subjects.id))
    .where(and(...conditions))
    .orderBy(desc(studyMaterials.createdAt));

  return c.json(items);
});

/**
 * POST /api/learning/materials
 */
learningRouter.post('/materials', requirePermission('learning', 'update'), async (c) => {
  const schoolId = c.get('schoolId');
  const session = c.get('session');
  const body = await c.req.json();
  const parsed = StudyMaterialCreateSchema.safeParse(body);

  if (!parsed.success) {
    return c.json({ error: 'Validation failed' }, 400);
  }

  const db = drizzle(c.env.DB);
  const id = `mat_${Date.now()}_${generateRandomHex(3)}`;

  await db.insert(studyMaterials).values({
    id,
    schoolId,
    classId: parsed.data.classId,
    subjectId: parsed.data.subjectId,
    title: parsed.data.title,
    description: parsed.data.description ?? null,
    fileUrl: parsed.data.fileUrl,
    fileType: parsed.data.fileType,
    uploadedByStaffId: session.userId,
    createdAt: new Date().toISOString(),
  });

  return c.json({ success: true, id }, 201);
});
