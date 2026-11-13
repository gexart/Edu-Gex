import { Hono } from 'hono';
import { eq, and, desc, sql, inArray } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/d1';
import {
  calculateStudentResult,
  assignRanks,
  computeToppers,
  type ResultEngineConfig,
  type StudentResultCalculationInput,
  type SpecialCode,
  parseCsv,
} from '@edugex/shared';
import {
  generateTabulationBroadsheetPdf,
  generateReportCardPdf,
  generateTopperCertificatePdf,
  type BroadsheetData,
  type ReportCardData,
} from '@edugex/pdf';
import {
  schools,
  classes,
  sections,
  subjects,
  students,
  examSchedules,
  examMarks,
  studentFeeDemands,
  examResultConfigs,
  examResultRuns,
  studentExamResults,
  studentSubjectResults,
  examMarksUploads,
  examRecheckRequests,
  examPrintLogs,
} from '../db/schema.ts';
import { requireAuth, requirePermission } from '../middleware/auth.ts';
import { generateRandomHex } from '../auth/crypto.ts';
import { logAuditEvent } from '../middleware/audit.ts';
import type { AppEnv } from '../types.ts';

export const resultsRouter = new Hono<AppEnv>();

resultsRouter.use('*', requireAuth());

/**
 * GET /api/results/config
 */
resultsRouter.get('/config', requirePermission('exams', 'read'), async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);

  const configs = await db
    .select()
    .from(examResultConfigs)
    .where(eq(examResultConfigs.schoolId, schoolId));

  if (configs.length > 0) {
    const cfg = configs[0]!;
    return c.json({
      ...cfg,
      termWeights: JSON.parse(cfg.termWeightsJson || '{}'),
      feeHoldThresholdInr: (cfg.feeHoldThresholdPaise / 100).toFixed(2),
    });
  }

  // Default config
  return c.json({
    graceMarksMax: 5,
    graceSubjectsMax: 2,
    compartmentSubjectsMax: 2,
    minAttendancePct: 75.0,
    feeHoldEnabled: true,
    feeHoldThresholdPaise: 0,
    feeHoldThresholdInr: '0.00',
    rankPolicy: 'standard',
    termWeights: {},
  });
});

/**
 * POST /api/results/config
 */
resultsRouter.post('/config', requirePermission('exams', 'update'), async (c) => {
  const schoolId = c.get('schoolId');
  const body = await c.req.json();
  const db = drizzle(c.env.DB);

  const existing = await db
    .select()
    .from(examResultConfigs)
    .where(eq(examResultConfigs.schoolId, schoolId));

  const now = new Date().toISOString();
  const termWeightsJson = JSON.stringify(body.termWeights ?? {});
  const graceMarksMax = Number(body.graceMarksMax ?? 5);
  const graceSubjectsMax = Number(body.graceSubjectsMax ?? 2);
  const compartmentSubjectsMax = Number(body.compartmentSubjectsMax ?? 2);
  const minAttendancePct = Number(body.minAttendancePct ?? 75.0);
  const feeHoldEnabled = body.feeHoldEnabled !== false;
  const feeHoldThresholdPaise = Number(body.feeHoldThresholdPaise ?? 0);
  const rankPolicy = body.rankPolicy === 'dense' ? 'dense' : 'standard';

  if (existing.length > 0) {
    await db
      .update(examResultConfigs)
      .set({
        termWeightsJson,
        graceMarksMax,
        graceSubjectsMax,
        compartmentSubjectsMax,
        minAttendancePct,
        feeHoldEnabled,
        feeHoldThresholdPaise,
        rankPolicy,
        updatedAt: now,
      })
      .where(eq(examResultConfigs.id, existing[0]!.id));
  } else {
    await db.insert(examResultConfigs).values({
      id: `erc_${generateRandomHex(8)}`,
      schoolId,
      academicYearId: body.academicYearId ?? 'ay_default',
      termWeightsJson,
      graceMarksMax,
      graceSubjectsMax,
      compartmentSubjectsMax,
      minAttendancePct,
      feeHoldEnabled,
      feeHoldThresholdPaise,
      rankPolicy,
      createdAt: now,
      updatedAt: now,
    });
  }

  return c.json({ message: 'Result configuration updated successfully' });
});

/**
 * GET /api/results/readiness
 * Readiness checklist before generating results
 */
resultsRouter.get('/readiness', requirePermission('exams', 'read'), async (c) => {
  const schoolId = c.get('schoolId');
  const examId = c.req.query('examId');
  const classId = c.req.query('classId');
  const db = drizzle(c.env.DB);

  // Schedules
  const schedQuery = db
    .select({
      id: examSchedules.id,
      examId: examSchedules.examId,
      classId: examSchedules.classId,
      subjectId: examSchedules.subjectId,
      maxMarks: examSchedules.maxMarks,
      className: classes.name,
      subjectName: subjects.name,
    })
    .from(examSchedules)
    .innerJoin(classes, eq(examSchedules.classId, classes.id))
    .innerJoin(subjects, eq(examSchedules.subjectId, subjects.id))
    .where(eq(examSchedules.schoolId, schoolId));

  const allSchedules = await schedQuery;
  const filteredSchedules = allSchedules.filter((s) => {
    if (examId && s.examId !== examId) return false;
    if (classId && s.classId !== classId) return false;
    return true;
  });

  const matrix = await Promise.all(
    filteredSchedules.map(async (s) => {
      const marksCount = await db
        .select({ count: sql<number>`count(*)` })
        .from(examMarks)
        .where(and(eq(examMarks.schoolId, schoolId), eq(examMarks.examScheduleId, s.id)));

      const totalStudents = await db
        .select({ count: sql<number>`count(*)` })
        .from(students)
        .where(and(eq(students.schoolId, schoolId), eq(students.classId, s.classId), eq(students.status, 'active')));

      const entered = Number(marksCount[0]?.count ?? 0);
      const expected = Number(totalStudents[0]?.count ?? 0);

      let status: 'not_started' | 'in_progress' | 'completed' = 'not_started';
      if (entered >= expected && expected > 0) status = 'completed';
      else if (entered > 0) status = 'in_progress';

      return {
        scheduleId: s.id,
        className: s.className,
        subjectName: s.subjectName,
        maxMarks: s.maxMarks,
        expectedStudents: expected,
        enteredMarks: entered,
        status,
        isMissing: entered < expected,
      };
    })
  );

  const missingSchedules = matrix.filter((m) => m.isMissing);
  const canGenerate = missingSchedules.length === 0;

  return c.json({
    canGenerate,
    totalSchedules: matrix.length,
    completedSchedules: matrix.filter((m) => m.status === 'completed').length,
    missingCount: missingSchedules.length,
    matrix,
  });
});

/**
 * POST /api/results/generate
 * One-click Result Generation Engine
 */
resultsRouter.post('/generate', requirePermission('exams', 'update'), async (c) => {
  const schoolId = c.get('schoolId');
  const userId = c.get('userId');
  const body = await c.req.json();
  const db = drizzle(c.env.DB);

  const examId = body.examId;
  const classId = body.classId;
  const sectionId = body.sectionId;

  // 1. Fetch Config
  const configs = await db
    .select()
    .from(examResultConfigs)
    .where(eq(examResultConfigs.schoolId, schoolId));
  const cfgRecord = configs[0];

  const engineConfig: ResultEngineConfig = {
    graceMarksMax: cfgRecord?.graceMarksMax ?? 5,
    graceSubjectsMax: cfgRecord?.graceSubjectsMax ?? 2,
    compartmentSubjectsMax: cfgRecord?.compartmentSubjectsMax ?? 2,
    minAttendancePct: cfgRecord?.minAttendancePct ?? 75.0,
    feeHoldEnabled: cfgRecord?.feeHoldEnabled ?? true,
    feeHoldThresholdPaise: cfgRecord?.feeHoldThresholdPaise ?? 0,
    rankPolicy: (cfgRecord?.rankPolicy === 'dense' ? 'dense' : 'standard'),
    bestOfN: cfgRecord?.bestOfNSubjects ?? undefined,
  };

  // 2. Fetch Students
  const stQuery = db
    .select()
    .from(students)
    .where(and(eq(students.schoolId, schoolId), eq(students.status, 'active')));

  const allActiveStudents = await stQuery;
  const targetStudents = allActiveStudents.filter((s) => {
    if (classId && s.classId !== classId) return false;
    if (sectionId && s.sectionId !== sectionId) return false;
    return true;
  });

  if (targetStudents.length === 0) {
    return c.json({ error: 'No active students found for the selected scope' }, 400);
  }

  // 3. Fetch Exam Schedules & Subjects
  const scheds = await db
    .select({
      id: examSchedules.id,
      examId: examSchedules.examId,
      classId: examSchedules.classId,
      subjectId: examSchedules.subjectId,
      maxMarks: examSchedules.maxMarks,
      passMarks: examSchedules.passMarks,
      subjectName: subjects.name,
      subjectCode: subjects.code,
    })
    .from(examSchedules)
    .innerJoin(subjects, eq(examSchedules.subjectId, subjects.id))
    .where(and(eq(examSchedules.schoolId, schoolId), eq(examSchedules.examId, examId)));

  // 4. Fetch All Marks for these schedules
  const schedIds = scheds.map((s) => s.id);
  const allMarks = schedIds.length > 0
    ? await db
        .select()
        .from(examMarks)
        .where(and(eq(examMarks.schoolId, schoolId), inArray(examMarks.examScheduleId, schedIds)))
    : [];

  // 5. Fetch Demands for fee clearance check
  const demands = await db
    .select()
    .from(studentFeeDemands)
    .where(eq(studentFeeDemands.schoolId, schoolId));

  // Build fee due map
  const feeDueMap = new Map<string, number>();
  for (const d of demands) {
    const unpaid = d.netAmountPaise - d.paidAmountPaise;
    if (unpaid > 0) {
      feeDueMap.set(d.studentId, (feeDueMap.get(d.studentId) ?? 0) + unpaid);
    }
  }

  // 6. Build Student Input records for Result Engine
  const studentInputs: StudentResultCalculationInput[] = targetStudents.map((st) => {
    const stScheds = scheds.filter((s) => s.classId === st.classId);
    const subInputs = stScheds.map((sc) => {
      const markRec = allMarks.find(
        (m) => m.examScheduleId === sc.id && m.studentId === st.id
      );

      let specialCode: SpecialCode | null = null;
      if (markRec?.isAbsent) specialCode = 'AB';
      else if (markRec?.isExempt) specialCode = 'EX';

      return {
        subjectId: sc.subjectId,
        subjectName: sc.subjectName,
        theoryMarks: markRec?.marksObtained ?? 0,
        practicalMarks: 0,
        internalMarks: 0,
        maxMarks: sc.maxMarks,
        passMarks: sc.passMarks,
        specialCode,
      };
    });

    return {
      studentId: st.id,
      studentName: `${st.firstName} ${st.lastName}`,
      rollNo: st.rollNo,
      classId: st.classId,
      sectionId: st.sectionId,
      subjects: subInputs,
      attendancePercentage: 90.0, // Default or computed from attendance
      unpaidFeePaise: feeDueMap.get(st.id) ?? 0,
    };
  });

  // 7. Execute Calculation Engine & Ranks
  const calculatedList = studentInputs.map((input) =>
    calculateStudentResult(input, engineConfig)
  );
  const rankedResults = assignRanks(calculatedList, engineConfig.rankPolicy);
  const { classToppers } = computeToppers(rankedResults);

  // 8. Create / Update Run
  const runId = `run_${generateRandomHex(8)}`;
  const now = new Date().toISOString();

  let passedCount = 0;
  let failedCount = 0;
  let compCount = 0;
  let withheldCount = 0;

  for (const r of rankedResults) {
    if (r.resultStatus === 'pass' || r.resultStatus === 'promoted_grace') passedCount++;
    else if (r.resultStatus === 'compartment') compCount++;
    else if (r.resultStatus === 'withheld') withheldCount++;
    else failedCount++;
  }

  const runName = `Results - ${examId} - ${classId ? `Class ${classId}` : 'All'}`;

  await db.insert(examResultRuns).values({
    id: runId,
    schoolId,
    academicYearId: targetStudents[0]?.academicYearId ?? 'ay_current',
    examId,
    name: runName,
    scope: classId ? (sectionId ? 'section' : 'class') : 'school',
    targetId: classId ?? schoolId,
    status: 'draft',
    totalStudents: rankedResults.length,
    passedStudents: passedCount,
    failedStudents: failedCount,
    compartmentStudents: compCount,
    withheldStudents: withheldCount,
    initiatedByUserId: userId,
    createdAt: now,
    updatedAt: now,
  });

  // 9. Persist Student Results & Subject Breakdown
  for (const r of rankedResults) {
    const studentResultId = `res_${generateRandomHex(8)}`;

    await db.insert(studentExamResults).values({
      id: studentResultId,
      schoolId,
      runId,
      studentId: r.studentId,
      academicYearId: targetStudents[0]?.academicYearId ?? 'ay_current',
      classId: r.classId,
      sectionId: r.sectionId,
      totalMaxMarks: r.totalMaxMarks,
      totalObtainedMarks: r.totalObtainedMarks,
      percentage: r.percentage,
      cgpa: r.cgpa,
      grade: r.grade,
      division: r.division,
      rankInClass: r.rankInClass ?? null,
      rankInSection: r.rankInSection ?? null,
      resultStatus: r.resultStatus,
      compartmentSubjectsJson: JSON.stringify(r.compartmentSubjects),
      graceMarksAwarded: r.graceMarksAwarded,
      attendancePercentage: r.attendancePercentage,
      feeHold: r.feeHold,
      feeDueAmountPaise: r.feeDueAmountPaise,
      revision: 1,
      calculatedAt: now,
    });

    for (const sub of r.subjects) {
      await db.insert(studentSubjectResults).values({
        id: `ssr_${generateRandomHex(8)}`,
        schoolId,
        studentResultId,
        studentId: r.studentId,
        subjectId: sub.subjectId,
        theoryMarks: sub.theoryMarks ?? null,
        practicalMarks: sub.practicalMarks ?? null,
        internalMarks: sub.internalMarks ?? null,
        totalObtained: sub.totalObtained,
        maxMarks: sub.maxMarks,
        percentage: sub.percentage,
        grade: sub.grade,
        gradePoint: sub.gradePoint,
        isPassed: sub.isPassed,
        graceMarks: sub.graceMarks,
        specialCode: sub.specialCode ?? null,
        remarks: sub.remarks ?? null,
      });
    }
  }

  await logAuditEvent(c, {
    action: 'GENERATE_RESULTS',
    resource: 'EXAM_RESULTS',
    resourceId: runId,
    newValues: {
      total: rankedResults.length,
      passed: passedCount,
      failed: failedCount,
      compartment: compCount,
    },
  });

  return c.json({
    runId,
    status: 'draft',
    totalStudents: rankedResults.length,
    passedStudents: passedCount,
    failedStudents: failedCount,
    compartmentStudents: compCount,
    withheldStudents: withheldCount,
    passPercentage: (
      (passedCount / Math.max(1, rankedResults.length)) *
      100
    ).toFixed(1),
    classToppers,
    message: 'Results generated successfully in DRAFT mode. Pending Principal approval.',
  });
});

/**
 * GET /api/results/runs
 */
resultsRouter.get('/runs', requirePermission('exams', 'read'), async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);

  const runs = await db
    .select()
    .from(examResultRuns)
    .where(eq(examResultRuns.schoolId, schoolId))
    .orderBy(desc(examResultRuns.createdAt));

  return c.json(runs);
});

/**
 * GET /api/results/runs/:id
 */
resultsRouter.get('/runs/:id', requirePermission('exams', 'read'), async (c) => {
  const schoolId = c.get('schoolId');
  const runId = c.req.param('id');
  const db = drizzle(c.env.DB);

  const runList = await db
    .select()
    .from(examResultRuns)
    .where(and(eq(examResultRuns.id, runId), eq(examResultRuns.schoolId, schoolId)));

  const run = runList[0];
  if (!run) return c.json({ error: 'Run not found' }, 404);

  const stResults = await db
    .select({
      id: studentExamResults.id,
      studentId: studentExamResults.studentId,
      percentage: studentExamResults.percentage,
      rank: studentExamResults.rankInClass,
      resultStatus: studentExamResults.resultStatus,
      division: studentExamResults.division,
      feeHold: studentExamResults.feeHold,
      studentName: sql<string>`${students.firstName} || ' ' || ${students.lastName}`,
      admissionNo: students.admissionNo,
      rollNo: students.rollNo,
      className: classes.name,
      sectionName: sections.name,
    })
    .from(studentExamResults)
    .innerJoin(students, eq(studentExamResults.studentId, students.id))
    .innerJoin(classes, eq(studentExamResults.classId, classes.id))
    .innerJoin(sections, eq(studentExamResults.sectionId, sections.id))
    .where(and(eq(studentExamResults.runId, runId), eq(studentExamResults.schoolId, schoolId)))
    .orderBy(studentExamResults.rankInClass);

  return c.json({
    run,
    students: stResults,
  });
});

/**
 * POST /api/results/runs/:id/approve
 */
resultsRouter.post('/runs/:id/approve', async (c) => {
  const role = c.get('role');
  if (!['super_admin', 'principal'].includes(role)) {
    return c.json({ error: 'Forbidden: Only Principal can approve results' }, 403);
  }

  const schoolId = c.get('schoolId');
  const userId = c.get('userId');
  const runId = c.req.param('id');
  const db = drizzle(c.env.DB);

  const now = new Date().toISOString();
  await db
    .update(examResultRuns)
    .set({
      status: 'approved',
      approvedByUserId: userId,
      approvedAt: now,
      updatedAt: now,
    })
    .where(and(eq(examResultRuns.id, runId), eq(examResultRuns.schoolId, schoolId)));

  return c.json({ message: 'Result run approved successfully' });
});

/**
 * POST /api/results/runs/:id/publish
 */
resultsRouter.post('/runs/:id/publish', async (c) => {
  const role = c.get('role');
  if (!['super_admin', 'principal'].includes(role)) {
    return c.json({ error: 'Forbidden: Only Principal can publish results' }, 403);
  }

  const schoolId = c.get('schoolId');
  const runId = c.req.param('id');
  const db = drizzle(c.env.DB);

  const now = new Date().toISOString();
  await db
    .update(examResultRuns)
    .set({
      status: 'published',
      publishedAt: now,
      updatedAt: now,
    })
    .where(and(eq(examResultRuns.id, runId), eq(examResultRuns.schoolId, schoolId)));

  await logAuditEvent(c, {
    action: 'PUBLISH_RESULTS',
    resource: 'EXAM_RESULTS',
    resourceId: runId,
  });

  return c.json({ message: 'Results published to parent and student portals successfully' });
});

/**
 * GET /api/results/broadsheet
 * Returns broadsheet tabular data
 */
resultsRouter.get('/broadsheet', requirePermission('exams', 'read'), async (c) => {
  const schoolId = c.get('schoolId');
  const runId = c.req.query('runId');
  const db = drizzle(c.env.DB);

  let runQuery = db.select().from(examResultRuns).where(eq(examResultRuns.schoolId, schoolId));
  if (runId) {
    runQuery = db
      .select()
      .from(examResultRuns)
      .where(and(eq(examResultRuns.id, runId), eq(examResultRuns.schoolId, schoolId)));
  }
  const runs = await runQuery;
  const currentRun = runs[0];
  if (!currentRun) return c.json({ error: 'No result run found' }, 404);

  const stResults = await db
    .select({
      id: studentExamResults.id,
      studentId: studentExamResults.studentId,
      totalMaxMarks: studentExamResults.totalMaxMarks,
      totalObtainedMarks: studentExamResults.totalObtainedMarks,
      percentage: studentExamResults.percentage,
      cgpa: studentExamResults.cgpa,
      grade: studentExamResults.grade,
      division: studentExamResults.division,
      rank: studentExamResults.rankInClass,
      resultStatus: studentExamResults.resultStatus,
      feeHold: studentExamResults.feeHold,
      studentName: sql<string>`${students.firstName} || ' ' || ${students.lastName}`,
      admissionNo: students.admissionNo,
      rollNo: students.rollNo,
      className: classes.name,
      sectionName: sections.name,
    })
    .from(studentExamResults)
    .innerJoin(students, eq(studentExamResults.studentId, students.id))
    .innerJoin(classes, eq(studentExamResults.classId, classes.id))
    .innerJoin(sections, eq(studentExamResults.sectionId, sections.id))
    .where(eq(studentExamResults.runId, currentRun.id))
    .orderBy(studentExamResults.rankInClass);

  const stResultIds = stResults.map((s) => s.id);
  const subResults = stResultIds.length > 0
    ? await db
        .select({
          studentResultId: studentSubjectResults.studentResultId,
          subjectId: studentSubjectResults.subjectId,
          subjectName: subjects.name,
          marksObtained: studentSubjectResults.totalObtained,
          grade: studentSubjectResults.grade,
          isPassed: studentSubjectResults.isPassed,
        })
        .from(studentSubjectResults)
        .innerJoin(subjects, eq(studentSubjectResults.subjectId, subjects.id))
        .where(inArray(studentSubjectResults.studentResultId, stResultIds))
    : [];

  const subjectSet = new Set<string>();
  subResults.forEach((s) => subjectSet.add(s.subjectName));
  const subjectNames = Array.from(subjectSet);

  const studentsRows = stResults.map((st) => ({
    ...st,
    subjects: subResults.filter((sr) => sr.studentResultId === st.id),
  }));

  return c.json({
    run: currentRun,
    subjectNames,
    students: studentsRows,
  });
});

/**
 * GET /api/results/print/broadsheet-pdf
 */
resultsRouter.get('/print/broadsheet-pdf', requirePermission('exams', 'read'), async (c) => {
  const schoolId = c.get('schoolId');
  const runId = c.req.query('runId');
  const db = drizzle(c.env.DB);

  const schList = await db.select().from(schools).where(eq(schools.id, schoolId));
  const sch = schList[0] || { name: 'EduGex Public School', email: 'school@edugex.com', phone: '+91 11 2345 6789' };

  let runQuery = db.select().from(examResultRuns).where(eq(examResultRuns.schoolId, schoolId));
  if (runId) {
    runQuery = db
      .select()
      .from(examResultRuns)
      .where(and(eq(examResultRuns.id, runId), eq(examResultRuns.schoolId, schoolId)));
  }
  const runs = await runQuery;
  const currentRun = runs[0];
  if (!currentRun) return c.json({ error: 'Run not found' }, 404);

  const stResults = await db
    .select({
      id: studentExamResults.id,
      studentId: studentExamResults.studentId,
      totalMaxMarks: studentExamResults.totalMaxMarks,
      totalObtainedMarks: studentExamResults.totalObtainedMarks,
      percentage: studentExamResults.percentage,
      cgpa: studentExamResults.cgpa,
      grade: studentExamResults.grade,
      division: studentExamResults.division,
      rank: studentExamResults.rankInClass,
      resultStatus: studentExamResults.resultStatus,
      studentName: sql<string>`${students.firstName} || ' ' || ${students.lastName}`,
      admissionNo: students.admissionNo,
      rollNo: students.rollNo,
      className: classes.name,
      sectionName: sections.name,
    })
    .from(studentExamResults)
    .innerJoin(students, eq(studentExamResults.studentId, students.id))
    .innerJoin(classes, eq(studentExamResults.classId, classes.id))
    .innerJoin(sections, eq(studentExamResults.sectionId, sections.id))
    .where(eq(studentExamResults.runId, currentRun.id))
    .orderBy(studentExamResults.rankInClass);

  const stResultIds = stResults.map((s) => s.id);
  const subResults = stResultIds.length > 0
    ? await db
        .select({
          studentResultId: studentSubjectResults.studentResultId,
          subjectName: subjects.name,
          marksObtained: studentSubjectResults.totalObtained,
          grade: studentSubjectResults.grade,
          isPassed: studentSubjectResults.isPassed,
        })
        .from(studentSubjectResults)
        .innerJoin(subjects, eq(studentSubjectResults.subjectId, subjects.id))
        .where(inArray(studentSubjectResults.studentResultId, stResultIds))
    : [];

  const subjectNames = Array.from(new Set(subResults.map((s) => s.subjectName)));

  const broadsheetData: BroadsheetData = {
    school: {
      name: sch.name,
      address: sch.email,
    },
    examTitle: currentRun.name,
    academicYear: currentRun.academicYearId,
    className: stResults[0]?.className ?? '10',
    sectionName: stResults[0]?.sectionName,
    subjectNames,
    students: stResults.map((st) => ({
      rollNo: st.rollNo,
      admissionNo: st.admissionNo,
      name: st.studentName,
      subjects: subResults.filter((sr) => sr.studentResultId === st.id),
      totalMarks: st.totalObtainedMarks,
      maxMarks: st.totalMaxMarks,
      percentage: st.percentage,
      cgpa: st.cgpa,
      rank: st.rank ?? undefined,
      resultStatus: st.resultStatus,
      division: st.division,
    })),
    summary: {
      totalStudents: currentRun.totalStudents,
      passedStudents: currentRun.passedStudents,
      failedStudents: currentRun.failedStudents,
      compartmentStudents: currentRun.compartmentStudents,
      passPercentage: Number(
        ((currentRun.passedStudents / Math.max(1, currentRun.totalStudents)) * 100).toFixed(1)
      ),
      classAverage: Number(
        (
          stResults.reduce((acc, curr) => acc + curr.percentage, 0) /
          Math.max(1, stResults.length)
        ).toFixed(1)
      ),
      classHighest: stResults[0]?.percentage ?? 0,
    },
    isDraft: currentRun.status === 'draft',
  };

  const pdfBytes = await generateTabulationBroadsheetPdf(broadsheetData);

  return new Response(pdfBytes, {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="Broadsheet_${currentRun.name}.pdf"`,
    },
  });
});

/**
 * GET /api/results/print/report-card-pdf/:studentId
 */
resultsRouter.get('/print/report-card-pdf/:studentId', async (c) => {
  const schoolId = c.get('schoolId');
  const role = c.get('role');
  const studentId = c.req.param('studentId');
  const runId = c.req.query('runId');
  const db = drizzle(c.env.DB);

  const schList = await db.select().from(schools).where(eq(schools.id, schoolId));
  const sch = schList[0] || { name: 'EduGex Public School', email: 'school@edugex.com', phone: '+91 11 2345 6789' };

  let stResQuery = db
    .select({
      id: studentExamResults.id,
      runId: studentExamResults.runId,
      studentId: studentExamResults.studentId,
      totalMaxMarks: studentExamResults.totalMaxMarks,
      totalObtainedMarks: studentExamResults.totalObtainedMarks,
      percentage: studentExamResults.percentage,
      cgpa: studentExamResults.cgpa,
      grade: studentExamResults.grade,
      division: studentExamResults.division,
      rank: studentExamResults.rankInClass,
      resultStatus: studentExamResults.resultStatus,
      feeHold: studentExamResults.feeHold,
      attendancePercentage: studentExamResults.attendancePercentage,
      studentName: sql<string>`${students.firstName} || ' ' || ${students.lastName}`,
      admissionNo: students.admissionNo,
      rollNo: students.rollNo,
      dob: students.dob,
      className: classes.name,
      sectionName: sections.name,
    })
    .from(studentExamResults)
    .innerJoin(students, eq(studentExamResults.studentId, students.id))
    .innerJoin(classes, eq(studentExamResults.classId, classes.id))
    .innerJoin(sections, eq(studentExamResults.sectionId, sections.id))
    .where(and(eq(studentExamResults.schoolId, schoolId), eq(studentExamResults.studentId, studentId)));

  if (runId) {
    stResQuery = db
      .select({
        id: studentExamResults.id,
        runId: studentExamResults.runId,
        studentId: studentExamResults.studentId,
        totalMaxMarks: studentExamResults.totalMaxMarks,
        totalObtainedMarks: studentExamResults.totalObtainedMarks,
        percentage: studentExamResults.percentage,
        cgpa: studentExamResults.cgpa,
        grade: studentExamResults.grade,
        division: studentExamResults.division,
        rank: studentExamResults.rankInClass,
        resultStatus: studentExamResults.resultStatus,
        feeHold: studentExamResults.feeHold,
        attendancePercentage: studentExamResults.attendancePercentage,
        studentName: sql<string>`${students.firstName} || ' ' || ${students.lastName}`,
        admissionNo: students.admissionNo,
        rollNo: students.rollNo,
        dob: students.dob,
        className: classes.name,
        sectionName: sections.name,
      })
      .from(studentExamResults)
      .innerJoin(students, eq(studentExamResults.studentId, students.id))
      .innerJoin(classes, eq(studentExamResults.classId, classes.id))
      .innerJoin(sections, eq(studentExamResults.sectionId, sections.id))
      .where(
        and(
          eq(studentExamResults.schoolId, schoolId),
          eq(studentExamResults.studentId, studentId),
          eq(studentExamResults.runId, runId)
        )
      );
  }

  const resList = await stResQuery;
  const res = resList[0];
  if (!res) return c.json({ error: 'Student result not found' }, 404);

  // Check run status for Parent/Student: only published results allowed
  const runs = await db.select().from(examResultRuns).where(eq(examResultRuns.id, res.runId));
  const currentRun = runs[0];
  if ((role === 'student' || role === 'parent') && currentRun?.status !== 'published') {
    return c.json({ error: 'Results have not been officially published yet' }, 403);
  }

  // Fetch subject breakdown
  const subList = await db
    .select({
      subjectName: subjects.name,
      maxMarks: studentSubjectResults.maxMarks,
      marksObtained: studentSubjectResults.totalObtained,
      grade: studentSubjectResults.grade,
      gradePoint: studentSubjectResults.gradePoint,
      theoryMarks: studentSubjectResults.theoryMarks,
      practicalMarks: studentSubjectResults.practicalMarks,
      internalMarks: studentSubjectResults.internalMarks,
      graceMarks: studentSubjectResults.graceMarks,
    })
    .from(studentSubjectResults)
    .innerJoin(subjects, eq(studentSubjectResults.subjectId, subjects.id))
    .where(eq(studentSubjectResults.studentResultId, res.id));

  const reportCardData: ReportCardData = {
    school: {
      name: sch.name,
      address: sch.email,
      contact: sch.phone,
    },
    examTitle: currentRun?.name ?? 'Annual Examination',
    academicYear: '2025-2026',
    student: {
      name: res.studentName,
      admissionNo: res.admissionNo,
      rollNo: res.rollNo ?? undefined,
      className: res.className,
      sectionName: res.sectionName,
      dob: res.dob ?? undefined,
      attendancePercentage: res.attendancePercentage,
    },
    subjects: subList,
    summary: {
      totalMarks: res.totalObtainedMarks,
      maxMarks: res.totalMaxMarks,
      percentage: res.percentage,
      cgpa: res.cgpa,
      resultStatus: res.resultStatus.toUpperCase(),
      division: res.division,
      rank: res.rank ?? undefined,
    },
    remarks: {
      classTeacher: res.resultStatus === 'pass' ? 'Good performance. Keep it up.' : 'Needs improvement.',
      principal: 'Promoted to the next academic grade.',
    },
    isDraft: currentRun?.status === 'draft',
    feeHold: res.feeHold,
  };

  const pdfBytes = await generateReportCardPdf(reportCardData);

  // Log reprint
  await db.insert(examPrintLogs).values({
    id: `plog_${generateRandomHex(8)}`,
    schoolId,
    userId: c.get('userId'),
    documentType: 'report_card',
    targetId: res.id,
    studentCount: 1,
    copyNumber: 1,
    isDuplicate: false,
    printedAt: new Date().toISOString(),
  });

  return new Response(pdfBytes, {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="${res.admissionNo}_ReportCard.pdf"`,
    },
  });
});

/**
 * GET /api/results/print/topper-certificate-pdf/:studentId
 */
resultsRouter.get('/print/topper-certificate-pdf/:studentId', requirePermission('exams', 'read'), async (c) => {
  const schoolId = c.get('schoolId');
  const studentId = c.req.param('studentId');
  const db = drizzle(c.env.DB);

  const schList = await db.select().from(schools).where(eq(schools.id, schoolId));
  const sch = schList[0] || { name: 'EduGex Public School', email: 'school@edugex.com' };

  const resList = await db
    .select({
      studentName: sql<string>`${students.firstName} || ' ' || ${students.lastName}`,
      admissionNo: students.admissionNo,
      className: classes.name,
      sectionName: sections.name,
      percentage: studentExamResults.percentage,
      rank: studentExamResults.rankInClass,
    })
    .from(studentExamResults)
    .innerJoin(students, eq(studentExamResults.studentId, students.id))
    .innerJoin(classes, eq(studentExamResults.classId, classes.id))
    .innerJoin(sections, eq(studentExamResults.sectionId, sections.id))
    .where(and(eq(studentExamResults.schoolId, schoolId), eq(studentExamResults.studentId, studentId)));

  const st = resList[0];
  if (!st) return c.json({ error: 'Student result not found' }, 404);

  const pdfBytes = await generateTopperCertificatePdf({
    school: {
      name: sch.name,
      address: sch.email,
    },
    student: {
      name: st.studentName,
      admissionNo: st.admissionNo,
      className: st.className,
      sectionName: st.sectionName,
    },
    examTitle: 'Annual Examination',
    academicYear: '2025-2026',
    rank: st.rank ?? 1,
    percentage: st.percentage,
    issueDate: new Date().toISOString().substring(0, 10),
  });

  return new Response(pdfBytes, {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="${st.admissionNo}_TopperCertificate.pdf"`,
    },
  });
});

/**
 * POST /api/results/marks/upload-template
 * Returns a pre-filled CSV template for class-subject-exam
 */
resultsRouter.post('/marks/upload-template', requirePermission('exams', 'read'), async (c) => {
  const schoolId = c.get('schoolId');
  const body = await c.req.json();
  const scheduleId = body.scheduleId;
  const db = drizzle(c.env.DB);

  const sched = await db.select().from(examSchedules).where(eq(examSchedules.id, scheduleId)).get();
  if (!sched) return c.json({ error: 'Exam schedule not found' }, 404);

  const classStudents = await db
    .select()
    .from(students)
    .where(and(eq(students.schoolId, schoolId), eq(students.classId, sched.classId), eq(students.status, 'active')))
    .orderBy(students.rollNo);

  let csv = 'Roll No,Admission No,Student Name,Marks Obtained (Max: ' + sched.maxMarks + '),Special Code (AB/ML/EX)\n';
  for (const st of classStudents) {
    csv += `"${st.rollNo ?? ''}","${st.admissionNo}","${st.firstName} ${st.lastName}","",""\n`;
  }

  return new Response(csv, {
    headers: {
      'Content-Type': 'text/csv',
      'Content-Disposition': `attachment; filename="MarksTemplate_${sched.id}.csv"`,
    },
  });
});

/**
 * POST /api/results/marks/preview-upload
 * Validates uploaded marks CSV row-by-row
 */
resultsRouter.post('/marks/preview-upload', requirePermission('exams', 'update'), async (c) => {
  const schoolId = c.get('schoolId');
  const body = await c.req.json();
  const { scheduleId, csvContent } = body;
  const db = drizzle(c.env.DB);

  const sched = await db.select().from(examSchedules).where(eq(examSchedules.id, scheduleId)).get();
  if (!sched) return c.json({ error: 'Schedule not found' }, 404);

  const parsed = parseCsv(csvContent);
  const rows = parsed.rows;

  const validRows: Array<{
    rollNo: string;
    admissionNo: string;
    studentName: string;
    marksObtained: number | null;
    specialCode?: SpecialCode | null;
  }> = [];

  const errors: Array<{ row: number; admissionNo?: string; error: string }> = [];

  const classStudents = await db
    .select()
    .from(students)
    .where(and(eq(students.schoolId, schoolId), eq(students.classId, sched.classId)));
  const studentMap = new Map(classStudents.map((s) => [s.admissionNo, s]));

  rows.forEach((r, idx) => {
    const rowNum = idx + 2;
    const admNo = r['Admission No']?.trim();
    const marksStr = r['Marks Obtained (Max: ' + sched.maxMarks + ')'] ?? r['Marks Obtained'];
    const spec = r['Special Code (AB/ML/EX)']?.trim().toUpperCase();

    if (!admNo) {
      errors.push({ row: rowNum, error: 'Admission Number is required' });
      return;
    }

    const st = studentMap.get(admNo);
    if (!st) {
      errors.push({ row: rowNum, admissionNo: admNo, error: 'Student not found in this class' });
      return;
    }

    let marks: number | null = null;
    let specialCode: SpecialCode | null = null;

    if (spec && ['AB', 'ML', 'EX', 'NA', 'WH'].includes(spec)) {
      specialCode = spec as SpecialCode;
    } else if (marksStr !== undefined && marksStr !== '') {
      const num = Number(marksStr);
      if (isNaN(num)) {
        errors.push({ row: rowNum, admissionNo: admNo, error: 'Marks must be a valid number' });
        return;
      }
      if (num < 0 || num > sched.maxMarks) {
        errors.push({
          row: rowNum,
          admissionNo: admNo,
          error: `Marks ${num} is out of range [0, ${sched.maxMarks}]`,
        });
        return;
      }
      marks = num;
    } else {
      errors.push({ row: rowNum, admissionNo: admNo, error: 'Marks or Special Code is required' });
      return;
    }

    validRows.push({
      rollNo: st.rollNo ?? '',
      admissionNo: admNo,
      studentName: `${st.firstName} ${st.lastName}`,
      marksObtained: marks,
      specialCode,
    });
  });

  return c.json({
    totalRows: rows.length,
    validCount: validRows.length,
    errorCount: errors.length,
    validRows,
    errors,
    canCommit: errors.length === 0,
  });
});

/**
 * POST /api/results/marks/commit-upload
 */
resultsRouter.post('/marks/commit-upload', requirePermission('exams', 'update'), async (c) => {
  const schoolId = c.get('schoolId');
  const userId = c.get('userId');
  const body = await c.req.json();
  const { scheduleId, fileName, validRows, proofAttachmentUrl } = body;
  const db = drizzle(c.env.DB);

  const sched = await db.select().from(examSchedules).where(eq(examSchedules.id, scheduleId)).get();
  if (!sched) return c.json({ error: 'Schedule not found' }, 404);

  const classStudents = await db
    .select()
    .from(students)
    .where(and(eq(students.schoolId, schoolId), eq(students.classId, sched.classId)));
  const studentMap = new Map(classStudents.map((s) => [s.admissionNo, s]));

  const now = new Date().toISOString();

  for (const r of validRows) {
    const st = studentMap.get(r.admissionNo);
    if (!st) continue;

    const existing = await db
      .select()
      .from(examMarks)
      .where(
        and(
          eq(examMarks.schoolId, schoolId),
          eq(examMarks.examScheduleId, scheduleId),
          eq(examMarks.studentId, st.id)
        )
      );

    const isAbsent = r.specialCode === 'AB';
    const isExempt = r.specialCode === 'EX';

    if (existing.length > 0) {
      await db
        .update(examMarks)
        .set({
          marksObtained: r.marksObtained,
          isAbsent,
          isExempt,
          enteredByStaffId: userId,
          updatedAt: now,
        })
        .where(eq(examMarks.id, existing[0]!.id));
    } else {
      await db.insert(examMarks).values({
        id: `mk_${generateRandomHex(8)}`,
        schoolId,
        examScheduleId: scheduleId,
        studentId: st.id,
        marksObtained: r.marksObtained,
        isAbsent,
        isExempt,
        isLocked: false,
        enteredByStaffId: userId,
        createdAt: now,
        updatedAt: now,
      });
    }
  }

  // Upload history log
  const uploadId = `upl_${generateRandomHex(8)}`;
  await db.insert(examMarksUploads).values({
    id: uploadId,
    schoolId,
    examScheduleId: scheduleId,
    fileName: fileName || 'marks_upload.csv',
    totalRows: validRows.length,
    validRows: validRows.length,
    errorRows: 0,
    committedByUserId: userId,
    proofAttachmentUrl: proofAttachmentUrl ?? null,
    createdAt: now,
  });

  return c.json({
    message: `Successfully saved ${validRows.length} student marks from ${fileName}`,
    uploadId,
  });
});

/**
 * POST /api/results/recheck/request
 * Re-evaluation / rechecking request
 */
resultsRouter.post('/recheck/request', async (c) => {
  const schoolId = c.get('schoolId');
  const body = await c.req.json();
  const db = drizzle(c.env.DB);

  const id = `rc_${generateRandomHex(8)}`;
  const now = new Date().toISOString();

  await db.insert(examRecheckRequests).values({
    id,
    schoolId,
    studentResultId: body.studentResultId,
    studentId: body.studentId,
    subjectId: body.subjectId,
    reason: body.reason,
    feePaid: Boolean(body.feePaid),
    status: 'pending',
    oldMarks: body.oldMarks,
    createdAt: now,
    updatedAt: now,
  });

  return c.json({ id, message: 'Recheck request submitted successfully' }, 201);
});

/**
 * GET /api/results/recheck/list
 */
resultsRouter.get('/recheck/list', requirePermission('exams', 'read'), async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);

  const list = await db
    .select({
      id: examRecheckRequests.id,
      studentId: examRecheckRequests.studentId,
      studentName: sql<string>`${students.firstName} || ' ' || ${students.lastName}`,
      admissionNo: students.admissionNo,
      subjectName: subjects.name,
      oldMarks: examRecheckRequests.oldMarks,
      newMarks: examRecheckRequests.newMarks,
      reason: examRecheckRequests.reason,
      status: examRecheckRequests.status,
      reviewerRemarks: examRecheckRequests.reviewerRemarks,
      createdAt: examRecheckRequests.createdAt,
    })
    .from(examRecheckRequests)
    .innerJoin(students, eq(examRecheckRequests.studentId, students.id))
    .innerJoin(subjects, eq(examRecheckRequests.subjectId, subjects.id))
    .where(eq(examRecheckRequests.schoolId, schoolId))
    .orderBy(desc(examRecheckRequests.createdAt));

  return c.json(list);
});
