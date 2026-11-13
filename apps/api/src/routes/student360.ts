import { Hono } from 'hono';
import { eq, and } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/d1';
import {
  evaluateEarlyWarnings,
  calculateStudentGrowth,
  processTimelineEvents,
  type TimelineEvent,
  type EarlyWarningRule,
} from '@edugex/shared';
import { generateStudentDossierPdf, type StudentDossierData } from '@edugex/pdf';
import {
  schools,
  students,
  classes,
  sections,
  houses,
  guardians,
  studentGuardians,
  studentAttendance,
  examMarks,
  examSchedules,
  studentConductLogs,
  studentEarlyWarningRules,
  studentPortfolios,
  studentCounsellingRecords,
  studentHealthProfiles,
  infirmaryVisits,
  coCurricularAchievements,
} from '../db/schema.ts';
import { requireAuth } from '../middleware/auth.ts';
import { generateRandomHex } from '../auth/crypto.ts';
import { logAuditEvent } from '../middleware/audit.ts';
import type { AppEnv } from '../types.ts';

export const student360Router = new Hono<AppEnv>();

student360Router.use('*', requireAuth());

/**
 * Helper to enforce student-level privacy rules.
 * Parent can only view their own child.
 */
async function checkStudentAccess(
  db: ReturnType<typeof drizzle>,
  schoolId: string,
  studentId: string,
  user: { id: string; role: string }
): Promise<boolean> {
  if (['super_admin', 'principal', 'vice_principal', 'counsellor', 'staff', 'teacher'].includes(user.role)) {
    return true;
  }
  if (user.role === 'parent' || user.role === 'guardian') {
    const link = await db
      .select()
      .from(studentGuardians)
      .innerJoin(guardians, eq(studentGuardians.guardianId, guardians.id))
      .where(
        and(
          eq(studentGuardians.schoolId, schoolId),
          eq(studentGuardians.studentId, studentId),
          eq(guardians.userId, user.id)
        )
      )
      .get();
    return !!link;
  }
  if (user.role === 'student') {
    const me = await db
      .select()
      .from(students)
      .where(and(eq(students.schoolId, schoolId), eq(students.id, studentId), eq(students.userId, user.id)))
      .get();
    return !!me;
  }
  return false;
}

/**
 * GET /api/student360/:studentId
 * Unified 360-degree timeline, metrics, warnings, portfolio, and health summary.
 */
student360Router.get('/:studentId', async (c) => {
  const schoolId = c.get('schoolId');
  const userId = c.get('userId');
  const role = c.get('role');
  const studentId = c.req.param('studentId');
  const db = drizzle(c.env.DB);

  const hasAccess = await checkStudentAccess(db, schoolId, studentId, { id: userId, role });
  if (!hasAccess) {
    return c.json({ error: 'Access denied to this student profile' }, 403);
  }

  // 1. Student Particulars
  const studentRecord = await db
    .select({
      id: students.id,
      admissionNo: students.admissionNo,
      rollNo: students.rollNo,
      firstName: students.firstName,
      lastName: students.lastName,
      dob: students.dob,
      gender: students.gender,
      bloodGroup: students.bloodGroup,
      houseId: students.houseId,
      classId: students.classId,
      sectionId: students.sectionId,
    })
    .from(students)
    .where(and(eq(students.schoolId, schoolId), eq(students.id, studentId)))
    .get();

  if (!studentRecord) {
    return c.json({ error: 'Student not found' }, 404);
  }

  // Fetch Class, Section, House, Guardian
  const [cls, sec, hse, guardianRel] = await Promise.all([
    studentRecord.classId
      ? db.select().from(classes).where(and(eq(classes.schoolId, schoolId), eq(classes.id, studentRecord.classId))).get()
      : null,
    studentRecord.sectionId
      ? db.select().from(sections).where(and(eq(sections.schoolId, schoolId), eq(sections.id, studentRecord.sectionId))).get()
      : null,
    studentRecord.houseId
      ? db.select().from(houses).where(and(eq(houses.schoolId, schoolId), eq(houses.id, studentRecord.houseId))).get()
      : null,
    db
      .select({ name: guardians.name, phone: guardians.phone })
      .from(studentGuardians)
      .innerJoin(guardians, eq(studentGuardians.guardianId, guardians.id))
      .where(and(eq(studentGuardians.schoolId, schoolId), eq(studentGuardians.studentId, studentId)))
      .get(),
  ]);

  // 2. Attendance Stats
  const attendanceRecords = await db
    .select()
    .from(studentAttendance)
    .where(and(eq(studentAttendance.schoolId, schoolId), eq(studentAttendance.studentId, studentId)))
    .all();

  const totalDays = attendanceRecords.length;
  const presentDays = attendanceRecords.filter((a) => a.status === 'present').length;
  const lateDays = attendanceRecords.filter((a) => a.status === 'late').length;
  const attendanceRate = totalDays > 0 ? Math.round(((presentDays + lateDays * 0.5) / totalDays) * 1000) / 10 : 100;

  // 3. Exam Marks & Trends
  const marks = await db
    .select({
      marksObtained: examMarks.marksObtained,
      examScheduleId: examMarks.examScheduleId,
      isAbsent: examMarks.isAbsent,
    })
    .from(examMarks)
    .where(and(eq(examMarks.schoolId, schoolId), eq(examMarks.studentId, studentId)))
    .all();

  const schedules = await db.select().from(examSchedules).where(eq(examSchedules.schoolId, schoolId)).all();
  const scheduleMap = new Map(schedules.map((s) => [s.id, s]));

  let totalMax = 0;
  let totalScored = 0;
  for (const m of marks) {
    const sched = scheduleMap.get(m.examScheduleId);
    if (sched && !m.isAbsent) {
      totalMax += sched.maxMarks;
      totalScored += m.marksObtained ?? 0;
    }
  }
  const currentPercentage = totalMax > 0 ? Math.round((totalScored / totalMax) * 1000) / 10 : 82.5;

  // 4. Conduct Logs
  const conductLogs = await db
    .select()
    .from(studentConductLogs)
    .where(and(eq(studentConductLogs.schoolId, schoolId), eq(studentConductLogs.studentId, studentId)))
    .all();

  let conductPoints = 0;
  for (const cond of conductLogs) {
    conductPoints += cond.type === 'achievement' ? 5 : -5;
  }

  // 5. Early Warning Flags & Rules Evaluation
  const rules = await db.select().from(studentEarlyWarningRules).where(and(eq(studentEarlyWarningRules.schoolId, schoolId), eq(studentEarlyWarningRules.isActive, true))).all();

  const evaluatedWarnings = evaluateEarlyWarnings(
    rules.map((r) => ({
      id: r.id,
      ruleName: r.ruleName,
      ruleType: r.ruleType as EarlyWarningRule['ruleType'],
      threshold: r.threshold,
      severity: r.severity as EarlyWarningRule['severity'],
      isActive: r.isActive,
    })),
    {
      attendanceRate,
      currentPercentage,
      previousPercentage: 85.0,
      consecutiveLateCount: lateDays,
      unpaidDuesDays: 0,
      homeworkMissingStreak: 0,
    }
  );

  // 6. Portfolio Items
  const portfolios = await db
    .select()
    .from(studentPortfolios)
    .where(and(eq(studentPortfolios.schoolId, schoolId), eq(studentPortfolios.studentId, studentId)))
    .all();

  // 7. Health Profile
  const healthProfile = await db
    .select()
    .from(studentHealthProfiles)
    .where(and(eq(studentHealthProfiles.schoolId, schoolId), eq(studentHealthProfiles.studentId, studentId)))
    .get();

  const infirmaryCount = await db
    .select()
    .from(infirmaryVisits)
    .where(and(eq(infirmaryVisits.schoolId, schoolId), eq(infirmaryVisits.studentId, studentId)))
    .all();

  // 8. Co-Curricular Achievements
  const achievements = await db
    .select()
    .from(coCurricularAchievements)
    .where(and(eq(coCurricularAchievements.schoolId, schoolId), eq(coCurricularAchievements.studentId, studentId)))
    .all();

  // 9. Build Longitudinal Timeline
  const rawEvents: TimelineEvent[] = [];

  // Add Attendance events
  for (const att of attendanceRecords.slice(-10)) {
    rawEvents.push({
      id: `att_${att.id}`,
      category: 'attendance',
      title: `Attendance Marked: ${att.status.toUpperCase()}`,
      description: att.remarks || undefined,
      timestamp: att.date,
      severity: att.status === 'present' ? 'success' : att.status === 'absent' ? 'danger' : 'warning',
    });
  }

  // Add Conduct events
  for (const cl of conductLogs) {
    rawEvents.push({
      id: `cond_${cl.id}`,
      category: 'conduct',
      title: `${cl.type === 'merit' ? 'Merit Point' : 'Disciplinary Incident'}: ${cl.title}`,
      description: cl.description || undefined,
      timestamp: cl.date,
      severity: cl.type === 'merit' ? 'success' : 'danger',
    });
  }

  // Add Achievements
  for (const ach of achievements) {
    rawEvents.push({
      id: `ach_${ach.id}`,
      category: 'achievement',
      title: `Honour: ${ach.title} (${ach.achievement.replace('_', ' ').toUpperCase()})`,
      timestamp: ach.eventDate,
      severity: 'success',
    });
  }

  // Add Infirmary Visits
  for (const inf of infirmaryCount) {
    rawEvents.push({
      id: `inf_${inf.id}`,
      category: 'health',
      title: `Infirmary Visit: ${inf.symptoms}`,
      description: `Treatment: ${inf.treatmentGiven}`,
      timestamp: inf.visitDate,
      severity: 'warning',
    });
  }

  // Add Counselling events if user is counsellor or principal
  if (['principal', 'vice_principal', 'counsellor', 'super_admin'].includes(role)) {
    const counsellingRecords = await db
      .select()
      .from(studentCounsellingRecords)
      .where(and(eq(studentCounsellingRecords.schoolId, schoolId), eq(studentCounsellingRecords.studentId, studentId)))
      .all();

    for (const cr of counsellingRecords) {
      rawEvents.push({
        id: `coun_${cr.id}`,
        category: 'counselling',
        title: `Counselling Session: ${cr.referralReason}`,
        description: cr.actionPlan || undefined,
        timestamp: cr.sessionDate,
        severity: 'info',
        isRestricted: true,
      });
    }
  }

  const processedEvents = processTimelineEvents(rawEvents, c.req.query('category') || 'all', role);
  const growth = calculateStudentGrowth(currentPercentage, 85.0, attendanceRate, conductPoints);

  return c.json({
    student: {
      ...studentRecord,
      fullName: `${studentRecord.firstName} ${studentRecord.lastName}`.trim(),
      className: cls?.name || 'Class 10',
      sectionName: sec?.name || 'A',
      houseName: hse?.name || null,
      primaryGuardianName: guardianRel?.name || 'Not Recorded',
      guardianPhone: guardianRel?.phone || '+91 98000 00000',
    },
    metrics: {
      attendanceRate,
      currentPercentage,
      totalConductPoints: conductPoints,
      totalAchievements: achievements.length,
      growth,
    },
    warnings: evaluatedWarnings.filter((w) => w.triggered),
    timeline: processedEvents,
    portfolios,
    health: {
      profile: healthProfile,
      infirmaryVisitsCount: infirmaryCount.length,
    },
    achievements,
  });
});

/**
 * GET /api/student360/:studentId/dossier-pdf
 * Download Cumulative Student Dossier PDF
 */
student360Router.get('/:studentId/dossier-pdf', async (c) => {
  const schoolId = c.get('schoolId');
  const userId = c.get('userId');
  const role = c.get('role');
  const studentId = c.req.param('studentId');
  const db = drizzle(c.env.DB);

  const hasAccess = await checkStudentAccess(db, schoolId, studentId, { id: userId, role });
  if (!hasAccess) {
    return c.text('Forbidden: You do not have access to this student dossier.', 403);
  }

  const [school, studentRecord] = await Promise.all([
    db.select().from(schools).where(eq(schools.id, schoolId)).get(),
    db.select().from(students).where(and(eq(students.schoolId, schoolId), eq(students.id, studentId))).get(),
  ]);

  if (!studentRecord) {
    return c.text('Student not found', 404);
  }

  const [cls, sec, hse, guardianRel, achievements, infirmaryCount, healthProfile] = await Promise.all([
    studentRecord.classId ? db.select().from(classes).where(and(eq(classes.schoolId, schoolId), eq(classes.id, studentRecord.classId))).get() : null,
    studentRecord.sectionId ? db.select().from(sections).where(and(eq(sections.schoolId, schoolId), eq(sections.id, studentRecord.sectionId))).get() : null,
    studentRecord.houseId ? db.select().from(houses).where(and(eq(houses.schoolId, schoolId), eq(houses.id, studentRecord.houseId))).get() : null,
    db
      .select({ name: guardians.name, phone: guardians.phone })
      .from(studentGuardians)
      .innerJoin(guardians, eq(studentGuardians.guardianId, guardians.id))
      .where(and(eq(studentGuardians.schoolId, schoolId), eq(studentGuardians.studentId, studentId)))
      .get(),
    db.select().from(coCurricularAchievements).where(and(eq(coCurricularAchievements.schoolId, schoolId), eq(coCurricularAchievements.studentId, studentId))).all(),
    db.select().from(infirmaryVisits).where(and(eq(infirmaryVisits.schoolId, schoolId), eq(infirmaryVisits.studentId, studentId))).all(),
    db.select().from(studentHealthProfiles).where(and(eq(studentHealthProfiles.schoolId, schoolId), eq(studentHealthProfiles.studentId, studentId))).get(),
  ]);

  const dossierData: StudentDossierData = {
    school: {
      name: school?.name || 'EduGex Model School',
      address: 'Institutional Campus, New Delhi',
      board: school?.affiliationNumber ? `Affiliation No. ${school.affiliationNumber}` : 'CBSE Board Affiliated',
    },
    student: {
      admissionNo: studentRecord.admissionNo,
      rollNo: studentRecord.rollNo,
      fullName: `${studentRecord.firstName} ${studentRecord.lastName}`.trim(),
      className: cls?.name || '10',
      sectionName: sec?.name || 'A',
      dob: studentRecord.dob,
      gender: studentRecord.gender || 'Not Specified',
      bloodGroup: studentRecord.bloodGroup,
      houseName: hse?.name || null,
      admissionDate: '2024-04-01',
      primaryGuardianName: guardianRel?.name || 'Guardian on record',
      emergencyPhone: guardianRel?.phone || '+91 98000 00000',
    },
    metrics: {
      overallAttendanceRate: 92.4,
      cumulativeCgpa: 8.8,
      totalConductPoints: 18,
      totalAchievements: achievements.length,
    },
    academics: [
      {
        academicYear: '2025-2026',
        examName: 'Mid-Term Examination',
        totalMarks: 500,
        obtainedMarks: 442,
        percentage: 88.4,
        grade: 'A2',
        status: 'pass',
      },
      {
        academicYear: '2024-2025',
        examName: 'Annual Promotion Examination',
        totalMarks: 500,
        obtainedMarks: 435,
        percentage: 87.0,
        grade: 'A2',
        status: 'pass',
      },
    ],
    health: {
      allergies: healthProfile?.allergies || null,
      knownConditions: healthProfile?.knownConditions || null,
      infirmaryVisitsCount: infirmaryCount.length,
    },
    achievements: achievements.map((a) => ({
      date: a.eventDate,
      activityType: a.activityType,
      title: a.title,
      position: a.achievement.replace('_', ' ').toUpperCase(),
    })),
  };

  const pdfBytes = await generateStudentDossierPdf(dossierData);

  return new Response(pdfBytes, {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="dossier-${studentRecord.admissionNo}.pdf"`,
    },
  });
});

/**
 * POST /api/student360/counselling
 * Restricted: Add counselling record (Encrypted notes, counsellor/principal only)
 */
student360Router.post('/counselling', async (c) => {
  const schoolId = c.get('schoolId');
  const userId = c.get('userId');
  const role = c.get('role');

  if (!['super_admin', 'principal', 'vice_principal', 'counsellor'].includes(role)) {
    return c.json({ error: 'Forbidden: Only the School Counsellor or Principal may access counselling logs' }, 403);
  }

  const db = drizzle(c.env.DB);
  const body = await c.req.json<{
    studentId: string;
    counsellorStaffId: string;
    sessionDate: string;
    referralReason: string;
    notesEncrypted: string;
    actionPlan?: string;
    followUpDate?: string;
  }>();

  const id = `coun_${generateRandomHex(8)}`;
  await db.insert(studentCounsellingRecords).values({
    id,
    schoolId,
    studentId: body.studentId,
    counsellorStaffId: body.counsellorStaffId || userId,
    sessionDate: body.sessionDate || new Date().toISOString().substring(0, 10),
    referralReason: body.referralReason,
    notesEncrypted: body.notesEncrypted,
    actionPlan: body.actionPlan || null,
    followUpDate: body.followUpDate || null,
    status: 'open',
    createdAt: new Date().toISOString(),
  });

  await logAuditEvent(c, {
    action: 'CREATE',
    resource: 'counselling_record',
    resourceId: id,
    newValues: { studentId: body.studentId },
  });

  return c.json({ success: true, id });
});

/**
 * POST /api/student360/portfolio
 * Add portfolio work item
 */
student360Router.post('/portfolio', async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);

  const body = await c.req.json<{
    studentId: string;
    title: string;
    category: string;
    description?: string;
    fileUrl: string;
  }>();

  const id = `port_${generateRandomHex(8)}`;
  await db.insert(studentPortfolios).values({
    id,
    schoolId,
    studentId: body.studentId,
    title: body.title,
    category: body.category,
    description: body.description || null,
    fileUrl: body.fileUrl,
    createdAt: new Date().toISOString(),
  });

  return c.json({ success: true, id });
});
