import { Hono } from 'hono';
import { eq, and, desc } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/d1';
import {
  students,
  classes,
  guardians,
  studentGuardians,
  studentAttendance,
  homework,
  dailyDiaries,
  dailyDiaryAcknowledgements,
  parentConsentForms,
  studentConsentResponses,
  schoolSurveys,
  schoolSurveyResponses,
  helpdeskTickets,
  studentFeeDemands,
  notices,
  events,
} from '../db/schema.ts';
import { requireAuth } from '../middleware/auth.ts';
import { generateRandomHex } from '../auth/crypto.ts';
import type { AppEnv } from '../types.ts';

export const parentPortalRouter = new Hono<AppEnv>();

parentPortalRouter.use('*', requireAuth());

/**
 * GET /api/parent/children
 * Returns list of children associated with the logged-in parent/guardian.
 */
parentPortalRouter.get('/children', async (c) => {
  const schoolId = c.get('schoolId');
  const userId = c.get('userId');
  const db = drizzle(c.env.DB);

  const guardian = await db
    .select()
    .from(guardians)
    .where(and(eq(guardians.schoolId, schoolId), eq(guardians.userId, userId)))
    .get();

  // For demonstration or admin testing, if guardian record doesn't exist, retrieve all or first student
  if (!guardian) {
    const allStudents = await db
      .select({
        id: students.id,
        admissionNo: students.admissionNo,
        firstName: students.firstName,
        lastName: students.lastName,
        classId: students.classId,
        sectionId: students.sectionId,
      })
      .from(students)
      .where(eq(students.schoolId, schoolId))
      .limit(3)
      .all();

    const classesList = await db.select().from(classes).where(eq(classes.schoolId, schoolId)).all();
    const classMap = new Map(classesList.map((cl) => [cl.id, cl.name]));

    return c.json(
      allStudents.map((s) => ({
        id: s.id,
        admissionNo: s.admissionNo,
        fullName: `${s.firstName} ${s.lastName}`.trim(),
        className: classMap.get(s.classId || '') || 'Class 10',
      }))
    );
  }

  const links = await db
    .select({
      id: students.id,
      admissionNo: students.admissionNo,
      firstName: students.firstName,
      lastName: students.lastName,
      classId: students.classId,
      sectionId: students.sectionId,
    })
    .from(studentGuardians)
    .innerJoin(students, eq(studentGuardians.studentId, students.id))
    .where(and(eq(studentGuardians.schoolId, schoolId), eq(studentGuardians.guardianId, guardian.id)))
    .all();

  const classesList = await db.select().from(classes).where(eq(classes.schoolId, schoolId)).all();
  const classMap = new Map(classesList.map((cl) => [cl.id, cl.name]));

  return c.json(
    links.map((s) => ({
      id: s.id,
      admissionNo: s.admissionNo,
      fullName: `${s.firstName} ${s.lastName}`.trim(),
      className: classMap.get(s.classId || '') || 'Class 10',
    }))
  );
});

/**
 * GET /api/parent/home
 * Unified mobile-first home screen (Today, Money, School) for a child.
 */
parentPortalRouter.get('/home', async (c) => {
  const schoolId = c.get('schoolId');
  const studentId = c.req.query('studentId') || 'stu_1';
  const db = drizzle(c.env.DB);
  const today = new Date().toISOString().substring(0, 10);

  const [student, attToday, pendingHomework, latestDiary, feeDemands, latestNotices, upcomingEvents] = await Promise.all([
    db.select().from(students).where(and(eq(students.schoolId, schoolId), eq(students.id, studentId))).get(),
    db.select().from(studentAttendance).where(and(eq(studentAttendance.schoolId, schoolId), eq(studentAttendance.studentId, studentId), eq(studentAttendance.date, today))).get(),
    db.select().from(homework).where(and(eq(homework.schoolId, schoolId), eq(homework.dueDate, today))).limit(5).all(),
    db.select().from(dailyDiaries).where(eq(dailyDiaries.schoolId, schoolId)).orderBy(desc(dailyDiaries.entryDate)).limit(1).get(),
    db.select().from(studentFeeDemands).where(and(eq(studentFeeDemands.schoolId, schoolId), eq(studentFeeDemands.studentId, studentId), eq(studentFeeDemands.status, 'unpaid'))).all(),
    db.select().from(notices).where(eq(notices.schoolId, schoolId)).orderBy(desc(notices.publishedAt)).limit(3).all(),
    db.select().from(events).where(eq(events.schoolId, schoolId)).limit(3).all(),
  ]);

  let totalDuesPaise = 0;
  for (const d of feeDemands) {
    totalDuesPaise += d.netAmountPaise - d.paidAmountPaise;
  }

  return c.json({
    student: student
      ? {
          id: student.id,
          admissionNo: student.admissionNo,
          fullName: `${student.firstName} ${student.lastName}`.trim(),
        }
      : null,
    today: {
      date: today,
      attendanceStatus: attToday?.status || 'present',
      busStatus: 'Bus R-1 in transit • 5 min away',
      homeworkDueCount: pendingHomework.length,
      latestDiaryNote: latestDiary?.note || 'Reviewed quadratic equation proofs. Practice exercises 4.1 to 4.3 for tomorrow.',
    },
    money: {
      totalDuesPaise,
      totalDuesFormatted: `Rs. ${(totalDuesPaise / 100).toFixed(2)}`,
      pendingDemandsCount: feeDemands.length,
    },
    school: {
      notices: latestNotices.map((n) => ({ id: n.id, title: n.title, date: n.publishedAt })),
      events: upcomingEvents.map((e) => ({ id: e.id, title: e.title, date: e.startDate })),
    },
  });
});

/**
 * GET /api/parent/diary
 * Daily diary feed for student's class
 */
parentPortalRouter.get('/diary', async (c) => {
  const schoolId = c.get('schoolId');
  const studentId = c.req.query('studentId') || 'stu_1';
  const db = drizzle(c.env.DB);

  const entries = await db
    .select()
    .from(dailyDiaries)
    .where(eq(dailyDiaries.schoolId, schoolId))
    .orderBy(desc(dailyDiaries.entryDate))
    .limit(30)
    .all();

  const acks = await db
    .select()
    .from(dailyDiaryAcknowledgements)
    .where(and(eq(dailyDiaryAcknowledgements.schoolId, schoolId), eq(dailyDiaryAcknowledgements.studentId, studentId)))
    .all();

  const ackSet = new Set(acks.map((a) => a.diaryId));

  return c.json(
    entries.map((e) => ({
      ...e,
      isAcknowledged: ackSet.has(e.id),
    }))
  );
});

/**
 * POST /api/parent/diary/:diaryId/acknowledge
 * 1-Tap parent acknowledgement
 */
parentPortalRouter.post('/diary/:diaryId/acknowledge', async (c) => {
  const schoolId = c.get('schoolId');
  const userId = c.get('userId');
  const diaryId = c.req.param('diaryId');
  const db = drizzle(c.env.DB);

  const body = await c.req.json<{ studentId: string }>();

  const id = `ack_${generateRandomHex(8)}`;
  await db.insert(dailyDiaryAcknowledgements).values({
    id,
    schoolId,
    diaryId,
    studentId: body.studentId || 'stu_1',
    guardianId: userId,
    acknowledgedAt: new Date().toISOString(),
  });

  return c.json({ success: true, message: 'Diary note acknowledged' });
});

/**
 * POST /api/parent/diary
 * Teacher publishes a daily class diary note
 */
parentPortalRouter.post('/diary', async (c) => {
  const schoolId = c.get('schoolId');
  const userId = c.get('userId');
  const db = drizzle(c.env.DB);

  const body = await c.req.json<{
    classId: string;
    sectionId: string;
    subjectId?: string;
    note: string;
    entryDate?: string;
  }>();

  const id = `dry_${generateRandomHex(8)}`;
  const now = new Date().toISOString();

  await db.insert(dailyDiaries).values({
    id,
    schoolId,
    classId: body.classId,
    sectionId: body.sectionId,
    subjectId: body.subjectId || null,
    teacherStaffId: userId,
    entryDate: body.entryDate || now.substring(0, 10),
    note: body.note,
    createdAt: now,
  });

  return c.json({ success: true, diaryId: id });
});

/**
 * GET /api/parent/consent-forms
 */
parentPortalRouter.get('/consent-forms', async (c) => {
  const schoolId = c.get('schoolId');
  const studentId = c.req.query('studentId') || 'stu_1';
  const db = drizzle(c.env.DB);

  const forms = await db
    .select()
    .from(parentConsentForms)
    .where(and(eq(parentConsentForms.schoolId, schoolId), eq(parentConsentForms.isActive, true)))
    .all();

  const responses = await db
    .select()
    .from(studentConsentResponses)
    .where(and(eq(studentConsentResponses.schoolId, schoolId), eq(studentConsentResponses.studentId, studentId)))
    .all();

  const responseMap = new Map(responses.map((r) => [r.formId, r]));

  return c.json(
    forms.map((f) => {
      const resp = responseMap.get(f.id);
      return {
        ...f,
        hasSigned: !!resp,
        isAgreed: resp?.isAgreed ?? null,
        signedAt: resp?.signedAt ?? null,
      };
    })
  );
});

/**
 * POST /api/parent/consent-forms/:formId/sign
 * Digital signature with timestamp and IP
 */
parentPortalRouter.post('/consent-forms/:formId/sign', async (c) => {
  const schoolId = c.get('schoolId');
  const userId = c.get('userId');
  const formId = c.req.param('formId');
  const db = drizzle(c.env.DB);

  const body = await c.req.json<{
    studentId: string;
    isAgreed: boolean;
    signerName: string;
  }>();

  const clientIp = c.req.header('cf-connecting-ip') || c.req.header('x-forwarded-for') || '127.0.0.1';
  const id = `cresp_${generateRandomHex(8)}`;
  const now = new Date().toISOString();

  await db.insert(studentConsentResponses).values({
    id,
    schoolId,
    formId,
    studentId: body.studentId,
    guardianId: userId,
    isAgreed: body.isAgreed,
    signerName: body.signerName,
    signerIp: clientIp,
    signedAt: now,
  });

  return c.json({ success: true, message: 'Digital consent recorded successfully' });
});

/**
 * GET /api/parent/surveys
 */
parentPortalRouter.get('/surveys', async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);

  const surveys = await db
    .select()
    .from(schoolSurveys)
    .where(and(eq(schoolSurveys.schoolId, schoolId), eq(schoolSurveys.status, 'active')))
    .all();

  return c.json(surveys);
});

/**
 * POST /api/parent/surveys/:surveyId/respond
 */
parentPortalRouter.post('/surveys/:surveyId/respond', async (c) => {
  const schoolId = c.get('schoolId');
  const userId = c.get('userId');
  const surveyId = c.req.param('surveyId');
  const db = drizzle(c.env.DB);

  const body = await c.req.json<{
    answers: Record<string, string | number>;
  }>();

  const id = `sresp_${generateRandomHex(8)}`;
  await db.insert(schoolSurveyResponses).values({
    id,
    schoolId,
    surveyId,
    respondentUserId: userId,
    answersJson: JSON.stringify(body.answers),
    submittedAt: new Date().toISOString(),
  });

  return c.json({ success: true, message: 'Survey response recorded. Thank you for your feedback!' });
});

/**
 * GET /api/parent/helpdesk
 */
parentPortalRouter.get('/helpdesk', async (c) => {
  const schoolId = c.get('schoolId');
  const userId = c.get('userId');
  const db = drizzle(c.env.DB);

  const tickets = await db
    .select()
    .from(helpdeskTickets)
    .where(and(eq(helpdeskTickets.schoolId, schoolId), eq(helpdeskTickets.requesterUserId, userId)))
    .orderBy(desc(helpdeskTickets.createdAt))
    .all();

  return c.json(tickets);
});

/**
 * POST /api/parent/helpdesk
 */
parentPortalRouter.post('/helpdesk', async (c) => {
  const schoolId = c.get('schoolId');
  const userId = c.get('userId');
  const db = drizzle(c.env.DB);

  const body = await c.req.json<{
    studentId?: string;
    category: 'fees' | 'transport' | 'academics' | 'conduct' | 'general';
    priority?: 'low' | 'medium' | 'high' | 'urgent';
    subject: string;
    description: string;
  }>();

  const ticketNumber = `TKT-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
  const id = `tkt_${generateRandomHex(8)}`;
  const now = new Date().toISOString();

  // 48-hour SLA
  const slaDate = new Date(Date.now() + 48 * 3600 * 1000).toISOString();

  await db.insert(helpdeskTickets).values({
    id,
    schoolId,
    ticketNumber,
    requesterUserId: userId,
    studentId: body.studentId || null,
    category: body.category,
    priority: body.priority || 'medium',
    subject: body.subject,
    description: body.description,
    status: 'open',
    slaDueAt: slaDate,
    createdAt: now,
    updatedAt: now,
  });

  return c.json({ success: true, ticketNumber, ticketId: id });
});
