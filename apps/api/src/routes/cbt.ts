import { Hono } from 'hono';
import { eq, and, desc } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/d1';
import { evaluateCbtAnswers, type CbtAnswerSubmission } from '@edugex/shared';
import {
  cbtTests,
  cbtTestQuestions,
  cbtAttempts,
  questionBank,
  classes,
  subjects,
} from '../db/schema.ts';
import { requireAuth } from '../middleware/auth.ts';
import { generateRandomHex } from '../auth/crypto.ts';
import type { AppEnv } from '../types.ts';

export const cbtRouter = new Hono<AppEnv>();

cbtRouter.use('*', requireAuth());

/**
 * GET /api/cbt/tests
 */
cbtRouter.get('/tests', async (c) => {
  const schoolId = c.get('schoolId');
  const classId = c.req.query('classId');
  const db = drizzle(c.env.DB);

  let query = db.select().from(cbtTests).where(eq(cbtTests.schoolId, schoolId)).$dynamic();
  if (classId) query = query.where(eq(cbtTests.classId, classId));

  const tests = await query.orderBy(desc(cbtTests.createdAt)).all();

  const enriched = await Promise.all(
    tests.map(async (t) => {
      const cls = await db.select().from(classes).where(eq(classes.id, t.classId)).get();
      const sub = await db.select().from(subjects).where(eq(subjects.id, t.subjectId)).get();
      return {
        ...t,
        className: cls?.name || 'Class',
        subjectName: sub?.name || 'Subject',
      };
    })
  );

  return c.json({ items: enriched });
});

/**
 * POST /api/cbt/tests
 */
cbtRouter.post('/tests', async (c) => {
  const schoolId = c.get('schoolId');
  const userId = c.get('userId');
  const db = drizzle(c.env.DB);

  const body = await c.req.json<{
    title: string;
    classId: string;
    subjectId: string;
    durationMinutes: number;
    totalMarks: number;
    passMarks: number;
    startWindow: string;
    endWindow: string;
    shuffleQuestions?: boolean;
    shuffleOptions?: boolean;
    questionIds: Array<{ questionId: string; marks: number }>;
  }>();

  const testId = `cbt_${generateRandomHex(8)}`;
  const now = new Date().toISOString();

  await db.insert(cbtTests).values({
    id: testId,
    schoolId,
    title: body.title,
    classId: body.classId,
    subjectId: body.subjectId,
    durationMinutes: body.durationMinutes || 60,
    totalMarks: body.totalMarks,
    passMarks: body.passMarks,
    startWindow: body.startWindow,
    endWindow: body.endWindow,
    shuffleQuestions: body.shuffleQuestions ?? true,
    shuffleOptions: body.shuffleOptions ?? true,
    status: 'scheduled',
    createdByStaffId: userId,
    createdAt: now,
  });

  let seq = 1;
  for (const q of body.questionIds || []) {
    await db.insert(cbtTestQuestions).values({
      id: `cbtq_${generateRandomHex(8)}`,
      schoolId,
      cbtTestId: testId,
      questionId: q.questionId,
      sequenceOrder: seq++,
      marks: q.marks || 1,
    });
  }

  return c.json({ success: true, id: testId }, 201);
});

/**
 * GET /api/cbt/tests/:id/start
 * Initiates or resumes a student CBT test attempt
 */
cbtRouter.get('/tests/:id/start', async (c) => {
  const schoolId = c.get('schoolId');
  const testId = c.req.param('id');
  const userId = c.get('userId');
  const db = drizzle(c.env.DB);

  const test = await db
    .select()
    .from(cbtTests)
    .where(and(eq(cbtTests.id, testId), eq(cbtTests.schoolId, schoolId)))
    .get();

  if (!test) {
    return c.json({ error: 'CBT Test not found' }, 404);
  }

  // Check if active attempt already exists
  let attempt = await db
    .select()
    .from(cbtAttempts)
    .where(
      and(
        eq(cbtAttempts.cbtTestId, testId),
        eq(cbtAttempts.studentId, userId),
        eq(cbtAttempts.schoolId, schoolId)
      )
    )
    .get();

  const now = new Date().toISOString();

  if (!attempt) {
    const attemptId = `cbta_${generateRandomHex(8)}`;
    await db.insert(cbtAttempts).values({
      id: attemptId,
      schoolId,
      cbtTestId: testId,
      studentId: userId,
      startedAt: now,
      tabSwitchCount: 0,
      answersJson: '[]',
      status: 'in_progress',
    });
    attempt = await db.select().from(cbtAttempts).where(eq(cbtAttempts.id, attemptId)).get();
  }

  // Fetch test questions
  const testQuestions = await db
    .select({
      id: questionBank.id,
      questionText: questionBank.questionText,
      questionType: questionBank.questionType,
      optionsJson: questionBank.optionsJson,
      marks: cbtTestQuestions.marks,
      sequenceOrder: cbtTestQuestions.sequenceOrder,
    })
    .from(cbtTestQuestions)
    .innerJoin(questionBank, eq(cbtTestQuestions.questionId, questionBank.id))
    .where(and(eq(cbtTestQuestions.cbtTestId, testId), eq(cbtTestQuestions.schoolId, schoolId)))
    .orderBy(cbtTestQuestions.sequenceOrder)
    .all();

  const questionsPayload = testQuestions.map((q) => {
    let options: string[] = [];
    if (q.optionsJson) {
      try {
        options = JSON.parse(q.optionsJson);
      } catch {
        options = [];
      }
    }
    return {
      id: q.id,
      questionText: q.questionText,
      questionType: q.questionType,
      options,
      marks: q.marks,
    };
  });

  return c.json({
    attemptId: attempt?.id,
    test: {
      id: test.id,
      title: test.title,
      durationMinutes: test.durationMinutes,
      totalMarks: test.totalMarks,
    },
    startedAt: attempt?.startedAt,
    tabSwitchCount: attempt?.tabSwitchCount || 0,
    questions: questionsPayload,
  });
});

/**
 * POST /api/cbt/attempts/:id/submit
 */
cbtRouter.post('/attempts/:id/submit', async (c) => {
  const schoolId = c.get('schoolId');
  const attemptId = c.req.param('id');
  const db = drizzle(c.env.DB);

  const attempt = await db
    .select()
    .from(cbtAttempts)
    .where(and(eq(cbtAttempts.id, attemptId), eq(cbtAttempts.schoolId, schoolId)))
    .get();

  if (!attempt) {
    return c.json({ error: 'Attempt not found' }, 404);
  }

  const test = await db
    .select()
    .from(cbtTests)
    .where(and(eq(cbtTests.id, attempt.cbtTestId), eq(cbtTests.schoolId, schoolId)))
    .get();

  if (!test) {
    return c.json({ error: 'Test not found' }, 404);
  }

  const body = await c.req.json<{
    answers: CbtAnswerSubmission[];
    tabSwitchCount?: number;
  }>();

  // Fetch questions with correct answers
  const qRows = await db
    .select({
      id: questionBank.id,
      correctAnswer: questionBank.correctAnswer,
      marks: cbtTestQuestions.marks,
    })
    .from(cbtTestQuestions)
    .innerJoin(questionBank, eq(cbtTestQuestions.questionId, questionBank.id))
    .where(eq(cbtTestQuestions.cbtTestId, attempt.cbtTestId))
    .all();

  const evalResult = evaluateCbtAnswers(qRows, body.answers || [], test.passMarks);
  const now = new Date().toISOString();

  await db
    .update(cbtAttempts)
    .set({
      submittedAt: now,
      tabSwitchCount: body.tabSwitchCount ?? attempt.tabSwitchCount,
      scoreObtained: evalResult.scoreObtained,
      isEvaluated: true,
      answersJson: JSON.stringify(body.answers || []),
      status: 'evaluated',
    })
    .where(eq(cbtAttempts.id, attemptId));

  return c.json({
    success: true,
    result: evalResult,
  });
});

