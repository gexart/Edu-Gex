import { Hono } from 'hono';
import { eq, and, desc } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/d1';
import {
  validateBlueprintStructure,
  selectQuestionsForBlueprint,
  generateQuestionPaperSets,
  type PaperBlueprintStructure,
  type QuestionBankItem,
} from '@edugex/shared';
import { generateQuestionPaperPdf, type QuestionPaperPdfData } from '@edugex/pdf';
import {
  schools,
  classes,
  subjects,
  questionBank,
  questionPaperBlueprints,
  questionPapers,
  lessonPlans,
  remedialGroups,
  remedialStudents,
  students,
} from '../db/schema.ts';
import { requireAuth } from '../middleware/auth.ts';
import { generateRandomHex } from '../auth/crypto.ts';
import type { AppEnv } from '../types.ts';

export const teacherWorkspaceRouter = new Hono<AppEnv>();

teacherWorkspaceRouter.use('*', requireAuth());

/**
 * GET /api/teacher/question-bank
 */
teacherWorkspaceRouter.get('/question-bank', async (c) => {
  const schoolId = c.get('schoolId');
  const classId = c.req.query('classId');
  const subjectId = c.req.query('subjectId');
  const chapter = c.req.query('chapter');
  const difficulty = c.req.query('difficulty');
  const db = drizzle(c.env.DB);

  let query = db
    .select()
    .from(questionBank)
    .where(eq(questionBank.schoolId, schoolId))
    .$dynamic();

  if (classId) {
    query = query.where(eq(questionBank.classId, classId));
  }
  if (subjectId) {
    query = query.where(eq(questionBank.subjectId, subjectId));
  }
  if (chapter) {
    query = query.where(eq(questionBank.chapter, chapter));
  }
  if (difficulty) {
    query = query.where(eq(questionBank.difficulty, difficulty));
  }

  const items = await query.orderBy(desc(questionBank.createdAt)).limit(100).all();

  return c.json({ items });
});

/**
 * POST /api/teacher/question-bank
 */
teacherWorkspaceRouter.post('/question-bank', async (c) => {
  const schoolId = c.get('schoolId');
  const userId = c.get('userId');
  const db = drizzle(c.env.DB);

  const body = await c.req.json<{
    classId: string;
    subjectId: string;
    chapter: string;
    topic?: string;
    questionText: string;
    questionType: 'mcq' | 'short' | 'long' | 'fill_in' | 'true_false' | 'match' | 'case_based';
    optionsJson?: string;
    correctAnswer: string;
    marks?: number;
    difficulty?: 'easy' | 'medium' | 'hard';
    bloomLevel?: 'remember' | 'understand' | 'apply' | 'analyze' | 'evaluate' | 'create';
    explanation?: string;
  }>();

  if (!body.classId || !body.subjectId || !body.chapter || !body.questionText || !body.correctAnswer) {
    return c.json({ error: 'Missing required question fields' }, 400);
  }

  const newId = `qb_${generateRandomHex(8)}`;
  const now = new Date().toISOString();

  await db.insert(questionBank).values({
    id: newId,
    schoolId,
    classId: body.classId,
    subjectId: body.subjectId,
    chapter: body.chapter,
    topic: body.topic || null,
    questionText: body.questionText,
    questionType: body.questionType || 'short',
    optionsJson: body.optionsJson || null,
    correctAnswer: body.correctAnswer,
    marks: body.marks || 1,
    difficulty: body.difficulty || 'medium',
    bloomLevel: body.bloomLevel || 'understand',
    explanation: body.explanation || null,
    createdByStaffId: userId,
    createdAt: now,
  });

  return c.json({ success: true, id: newId }, 201);
});

/**
 * GET /api/teacher/blueprints
 */
teacherWorkspaceRouter.get('/blueprints', async (c) => {
  const schoolId = c.get('schoolId');
  const classId = c.req.query('classId');
  const subjectId = c.req.query('subjectId');
  const db = drizzle(c.env.DB);

  let query = db
    .select()
    .from(questionPaperBlueprints)
    .where(eq(questionPaperBlueprints.schoolId, schoolId))
    .$dynamic();

  if (classId) query = query.where(eq(questionPaperBlueprints.classId, classId));
  if (subjectId) query = query.where(eq(questionPaperBlueprints.subjectId, subjectId));

  const items = await query.orderBy(desc(questionPaperBlueprints.createdAt)).all();
  return c.json({ items });
});

/**
 * POST /api/teacher/blueprints
 */
teacherWorkspaceRouter.post('/blueprints', async (c) => {
  const schoolId = c.get('schoolId');
  const userId = c.get('userId');
  const db = drizzle(c.env.DB);

  const body = await c.req.json<{
    title: string;
    classId: string;
    subjectId: string;
    totalMarks: number;
    durationMinutes: number;
    generalInstructions?: string;
    structure: PaperBlueprintStructure;
  }>();

  const validation = validateBlueprintStructure(body.structure);
  if (!validation.isValid) {
    return c.json({ error: 'Invalid blueprint structure', details: validation.errors }, 400);
  }

  const newId = `bp_${generateRandomHex(8)}`;
  const now = new Date().toISOString();

  await db.insert(questionPaperBlueprints).values({
    id: newId,
    schoolId,
    title: body.title,
    classId: body.classId,
    subjectId: body.subjectId,
    totalMarks: body.totalMarks,
    durationMinutes: body.durationMinutes || 180,
    generalInstructions: body.generalInstructions || null,
    structureJson: JSON.stringify(body.structure),
    createdByStaffId: userId,
    createdAt: now,
  });

  return c.json({ success: true, id: newId }, 201);
});

/**
 * POST /api/teacher/papers/generate
 * Generates Sets A, B, and C from blueprint & bank
 */
teacherWorkspaceRouter.post('/papers/generate', async (c) => {
  const schoolId = c.get('schoolId');
  const userId = c.get('userId');
  const db = drizzle(c.env.DB);

  const body = await c.req.json<{
    blueprintId: string;
    paperTitle: string;
    examScheduleId?: string;
  }>();

  const bpRecord = await db
    .select()
    .from(questionPaperBlueprints)
    .where(and(eq(questionPaperBlueprints.id, body.blueprintId), eq(questionPaperBlueprints.schoolId, schoolId)))
    .get();

  if (!bpRecord) {
    return c.json({ error: 'Blueprint not found' }, 404);
  }

  const structure: PaperBlueprintStructure = JSON.parse(bpRecord.structureJson);

  // Retrieve matching questions from question bank
  const pool = await db
    .select()
    .from(questionBank)
    .where(
      and(
        eq(questionBank.schoolId, schoolId),
        eq(questionBank.classId, bpRecord.classId),
        eq(questionBank.subjectId, bpRecord.subjectId)
      )
    )
    .all();

  const itemsPool: QuestionBankItem[] = pool.map((q) => ({
    id: q.id,
    chapter: q.chapter,
    topic: q.topic,
    questionText: q.questionText,
    questionType: q.questionType as QuestionBankItem['questionType'],
    optionsJson: q.optionsJson,
    correctAnswer: q.correctAnswer,
    marks: q.marks,
    difficulty: q.difficulty as QuestionBankItem['difficulty'],
    bloomLevel: q.bloomLevel as QuestionBankItem['bloomLevel'],
    explanation: q.explanation,
  }));

  const selectedQuestions = selectQuestionsForBlueprint(structure, itemsPool);
  const sets = generateQuestionPaperSets(structure, selectedQuestions, ['Set A', 'Set B', 'Set C']);

  const generatedPaperIds: string[] = [];
  const now = new Date().toISOString();

  for (const setPaper of sets) {
    const qpId = `qp_${generateRandomHex(8)}`;
    await db.insert(questionPapers).values({
      id: qpId,
      schoolId,
      blueprintId: bpRecord.id,
      examScheduleId: body.examScheduleId || null,
      paperTitle: body.paperTitle,
      classId: bpRecord.classId,
      subjectId: bpRecord.subjectId,
      setCode: setPaper.setCode,
      totalMarks: setPaper.totalMarks,
      durationMinutes: setPaper.durationMinutes,
      status: 'draft',
      paperDataJson: JSON.stringify(setPaper),
      createdByStaffId: userId,
      createdAt: now,
    });
    generatedPaperIds.push(qpId);
  }

  return c.json({
    success: true,
    message: 'Generated Sets A, B, and C successfully',
    paperIds: generatedPaperIds,
  });
});

/**
 * GET /api/teacher/papers/:id/pdf
 */
teacherWorkspaceRouter.get('/papers/:id/pdf', async (c) => {
  const schoolId = c.get('schoolId');
  const paperId = c.req.param('id');
  const db = drizzle(c.env.DB);

  const paper = await db
    .select()
    .from(questionPapers)
    .where(and(eq(questionPapers.id, paperId), eq(questionPapers.schoolId, schoolId)))
    .get();

  if (!paper) {
    return c.json({ error: 'Question paper not found' }, 404);
  }

  const school = await db.select().from(schools).where(eq(schools.id, schoolId)).get();
  const cls = await db.select().from(classes).where(eq(classes.id, paper.classId)).get();
  const sub = await db.select().from(subjects).where(eq(subjects.id, paper.subjectId)).get();

  const paperData = JSON.parse(paper.paperDataJson);

  const pdfData: QuestionPaperPdfData = {
    school: {
      name: school?.name || 'Institutional School of Excellence',
      address: 'Central Campus, Affiliated to CBSE',
      board: 'CBSE / ICSE Board',
    },
    paperTitle: paper.paperTitle,
    className: cls?.name || 'Class 10',
    subjectName: sub?.name || 'Science',
    setCode: paper.setCode,
    totalMarks: paper.totalMarks,
    durationMinutes: paper.durationMinutes,
    sections: (paperData.sections as Array<{ sectionName: string; sectionInstructions?: string; questions: Array<{ questionNumber: number; questionText: string; questionType: string; parsedOptions?: string[]; marks: number }> }>).map((s) => ({
      sectionName: s.sectionName,
      sectionInstructions: s.sectionInstructions,
      questions: s.questions.map((q) => ({
        questionNumber: q.questionNumber,
        questionText: q.questionText,
        questionType: q.questionType,
        options: q.parsedOptions,
        marks: q.marks,
      })),
    })),
  };

  const pdfBytes = await generateQuestionPaperPdf(pdfData);

  return new Response(pdfBytes, {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="QuestionPaper_${paper.setCode}.pdf"`,
    },
  });
});

/**
 * GET /api/teacher/lesson-plans
 */
teacherWorkspaceRouter.get('/lesson-plans', async (c) => {
  const schoolId = c.get('schoolId');
  const teacherId = c.req.query('teacherId');
  const db = drizzle(c.env.DB);

  let query = db.select().from(lessonPlans).where(eq(lessonPlans.schoolId, schoolId)).$dynamic();
  if (teacherId) query = query.where(eq(lessonPlans.teacherStaffId, teacherId));

  const items = await query.orderBy(desc(lessonPlans.plannedDate)).all();
  return c.json({ items });
});

/**
 * POST /api/teacher/lesson-plans
 */
teacherWorkspaceRouter.post('/lesson-plans', async (c) => {
  const schoolId = c.get('schoolId');
  const userId = c.get('userId');
  const db = drizzle(c.env.DB);

  const body = await c.req.json<{
    classId: string;
    subjectId: string;
    planType?: 'yearly' | 'unit' | 'daily';
    chapterTitle: string;
    learningOutcomes: string;
    pedagogyMethods?: string;
    resourcesNeeded?: string;
    assessmentStrategy?: string;
    plannedDate: string;
  }>();

  const newId = `lp_${generateRandomHex(8)}`;
  const now = new Date().toISOString();

  await db.insert(lessonPlans).values({
    id: newId,
    schoolId,
    teacherStaffId: userId,
    classId: body.classId,
    subjectId: body.subjectId,
    planType: body.planType || 'daily',
    chapterTitle: body.chapterTitle,
    learningOutcomes: body.learningOutcomes,
    pedagogyMethods: body.pedagogyMethods || null,
    resourcesNeeded: body.resourcesNeeded || null,
    assessmentStrategy: body.assessmentStrategy || null,
    plannedDate: body.plannedDate,
    completionStatus: 'planned',
    createdAt: now,
  });

  return c.json({ success: true, id: newId }, 201);
});

/**
 * GET /api/teacher/remedials
 */
teacherWorkspaceRouter.get('/remedials', async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);

  const groups = await db
    .select()
    .from(remedialGroups)
    .where(eq(remedialGroups.schoolId, schoolId))
    .all();

  const enriched = await Promise.all(
    groups.map(async (grp) => {
      const studentRows = await db
        .select({
          id: remedialStudents.id,
          studentId: remedialStudents.studentId,
          initialScorePercent: remedialStudents.initialScorePercent,
          currentScorePercent: remedialStudents.currentScorePercent,
          status: remedialStudents.status,
          firstName: students.firstName,
          lastName: students.lastName,
          admissionNo: students.admissionNo,
        })
        .from(remedialStudents)
        .leftJoin(students, eq(remedialStudents.studentId, students.id))
        .where(and(eq(remedialStudents.schoolId, schoolId), eq(remedialStudents.groupId, grp.id)))
        .all();

      const enrichedStudents = studentRows.map((s) => ({
        ...s,
        fullName: `${s.firstName || ''} ${s.lastName || ''}`.trim() || 'Student',
      }));

      return {
        ...grp,
        students: enrichedStudents,
      };
    })
  );

  return c.json({ items: enriched });
});

/**
 * POST /api/teacher/remedials
 */
teacherWorkspaceRouter.post('/remedials', async (c) => {
  const schoolId = c.get('schoolId');
  const userId = c.get('userId');
  const db = drizzle(c.env.DB);

  const body = await c.req.json<{
    title: string;
    subjectId: string;
    classId: string;
    scoreThresholdPercent?: number;
    description?: string;
    studentIds: Array<{ studentId: string; initialScorePercent: number }>;
  }>();

  const newGroupId = `rem_${generateRandomHex(8)}`;
  const now = new Date().toISOString();

  await db.insert(remedialGroups).values({
    id: newGroupId,
    schoolId,
    title: body.title,
    subjectId: body.subjectId,
    classId: body.classId,
    teacherStaffId: userId,
    scoreThresholdPercent: body.scoreThresholdPercent || 40.0,
    description: body.description || null,
    status: 'active',
    createdAt: now,
  });

  for (const st of body.studentIds || []) {
    await db.insert(remedialStudents).values({
      id: `rems_${generateRandomHex(8)}`,
      schoolId,
      groupId: newGroupId,
      studentId: st.studentId,
      initialScorePercent: st.initialScorePercent,
      currentScorePercent: st.initialScorePercent,
      status: 'needs_support',
      addedAt: now,
    });
  }

  return c.json({ success: true, id: newGroupId }, 201);
});
