import { Hono } from 'hono';
import { eq, and, desc } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/d1';
import {
  examDateSheets,
  examSeatingPlans,
  examInvigilationRosters,
  examBundleLogistics,
  exams,
  classes,
  subjects,
  students,
  staff,
  schools,
} from '../db/schema.ts';
import {
  checkDateSheetElectiveClashes,
  generateMixedClassSeating,
  generateInvigilationRoster,
  type ExamScheduleEntry,
  type StudentElectiveProfile,
  type ExaminationRoom,
  type SeatingCandidate,
  type InvigilationSlot,
  type FacultyInvigilator,
} from '@edugex/shared';
import { generateExamSeatingChartPdf } from '@edugex/pdf';
import { requireAuth } from '../middleware/auth.ts';
import { generateRandomHex } from '../auth/crypto.ts';
import type { AppEnv } from '../types.ts';

export const examLogisticsRouter = new Hono<AppEnv>();

// ============================================================================
// 1. DATE-SHEET GENERATOR & ELECTIVE CLASH CHECK
// ============================================================================

examLogisticsRouter.get('/date-sheets/:examId', requireAuth, async (c) => {
  const schoolId = c.get('schoolId');
  const examId = c.req.param('examId');
  const db = drizzle(c.env.DB);

  const sheets = await db
    .select({
      sheet: examDateSheets,
      className: classes.name,
      subjectName: subjects.name,
    })
    .from(examDateSheets)
    .leftJoin(classes, eq(examDateSheets.classId, classes.id))
    .leftJoin(subjects, eq(examDateSheets.subjectId, subjects.id))
    .where(and(eq(examDateSheets.schoolId, schoolId), eq(examDateSheets.examId, examId)))
    .orderBy(desc(examDateSheets.examDate));

  // Run elective clash detection
  const studentRows = await db.select().from(students).where(eq(students.schoolId, schoolId)).limit(50);
  const subjectRows = await db.select().from(subjects).where(eq(subjects.schoolId, schoolId)).all();

  const scheduleEntries: ExamScheduleEntry[] = sheets.map((s) => ({
    id: s.sheet.id,
    examId: s.sheet.examId,
    classId: s.sheet.classId,
    subjectId: s.sheet.subjectId,
    subjectName: s.subjectName || 'Subject',
    examDate: s.sheet.examDate,
    startTime: s.sheet.startTime,
    endTime: s.sheet.endTime,
  }));

  const studentProfiles: StudentElectiveProfile[] = studentRows.map((st) => ({
    studentId: st.id,
    studentName: `${st.firstName} ${st.lastName}`,
    classId: st.classId,
    enrolledSubjectIds: subjectRows.slice(0, 5).map((sub) => sub.id),
  }));

  const clashes = checkDateSheetElectiveClashes(scheduleEntries, studentProfiles);

  return c.json({ sheets, clashes });
});

examLogisticsRouter.post('/date-sheets', requireAuth, async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);
  const body = await c.req.json();
  const now = new Date().toISOString();

  const sheetId = `ds_${generateRandomHex(8)}`;
  await db.insert(examDateSheets).values({
    id: sheetId,
    schoolId,
    examId: body.examId,
    classId: body.classId,
    subjectId: body.subjectId,
    examDate: body.examDate,
    startTime: body.startTime || '09:30 AM',
    endTime: body.endTime || '12:30 PM',
    durationMinutes: Number(body.durationMinutes) || 180,
    maxMarks: Number(body.maxMarks) || 80,
    isGapDayBefore: Boolean(body.isGapDayBefore),
    createdAt: now,
  });

  return c.json({ success: true, sheetId });
});

// ============================================================================
// 2. MIXED-CLASS SEATING PLAN GENERATOR
// ============================================================================

examLogisticsRouter.post('/seating/generate', requireAuth, async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);
  const { examId, classAId, classBId } = await c.req.json();

  const classARows = await db.select().from(students).where(and(eq(students.schoolId, schoolId), eq(students.classId, classAId || 'cls_09'))).all();
  const classBRows = await db.select().from(students).where(and(eq(students.schoolId, schoolId), eq(students.classId, classBId || 'cls_11'))).all();

  const rooms: ExaminationRoom[] = [
    { roomNumber: 'Room 201', benchCount: 20 },
    { roomNumber: 'Room 202', benchCount: 20 },
    { roomNumber: 'Room 203', benchCount: 20 },
    { roomNumber: 'Room 204', benchCount: 20 },
  ];

  const classACandidates: SeatingCandidate[] = classARows.map((s) => ({
    studentId: s.id,
    studentName: `${s.firstName} ${s.lastName}`,
    classId: s.classId,
    className: 'Class 9',
    rollNo: s.rollNo || '0901',
  }));

  const classBCandidates: SeatingCandidate[] = classBRows.map((s) => ({
    studentId: s.id,
    studentName: `${s.firstName} ${s.lastName}`,
    classId: s.classId,
    className: 'Class 11',
    rollNo: s.rollNo || '1101',
  }));

  const seatingOutput = generateMixedClassSeating(rooms, classACandidates, classBCandidates);

  // Clear previous allocations and save new
  await db.delete(examSeatingPlans).where(and(eq(examSeatingPlans.schoolId, schoolId), eq(examSeatingPlans.examId, examId)));

  for (const alloc of seatingOutput.allocations) {
    await db.insert(examSeatingPlans).values({
      id: `seat_${generateRandomHex(8)}`,
      schoolId,
      examId,
      roomNumber: alloc.roomNumber,
      deskNumber: String(alloc.benchNumber),
      studentId: alloc.studentId,
      seatLabel: alloc.seatCode,
    });
  }

  return c.json({
    success: true,
    totalSeatsAllocated: seatingOutput.allocations.length,
    roomsUsed: seatingOutput.roomsUsed,
  });
});

examLogisticsRouter.get('/seating/:examId', requireAuth, async (c) => {
  const schoolId = c.get('schoolId');
  const examId = c.req.param('examId');
  const db = drizzle(c.env.DB);

  const plans = await db
    .select({
      plan: examSeatingPlans,
      studentFirstName: students.firstName,
      studentLastName: students.lastName,
      studentRollNo: students.rollNo,
      className: classes.name,
    })
    .from(examSeatingPlans)
    .leftJoin(students, eq(examSeatingPlans.studentId, students.id))
    .leftJoin(classes, eq(students.classId, classes.id))
    .where(and(eq(examSeatingPlans.schoolId, schoolId), eq(examSeatingPlans.examId, examId)))
    .orderBy(desc(examSeatingPlans.roomNumber));

  return c.json({ plans });
});

// Seating Chart PDF Stream
examLogisticsRouter.get('/seating-pdf/:examId/:roomNumber', async (c) => {
  const db = drizzle(c.env.DB);
  const examId = c.req.param('examId');
  const roomNumber = c.req.param('roomNumber');

  const exam = await db.select().from(exams).where(eq(exams.id, examId)).get();
  const school = exam ? await db.select().from(schools).where(eq(schools.id, exam.schoolId)).get() : null;

  const seats = await db
    .select({
      plan: examSeatingPlans,
      studentFirstName: students.firstName,
      studentLastName: students.lastName,
      studentRollNo: students.rollNo,
      className: classes.name,
    })
    .from(examSeatingPlans)
    .leftJoin(students, eq(examSeatingPlans.studentId, students.id))
    .leftJoin(classes, eq(students.classId, classes.id))
    .where(and(eq(examSeatingPlans.examId, examId), eq(examSeatingPlans.roomNumber, roomNumber)));

  // Group by benchNumber
  interface BenchCandidate {
    studentName: string;
    className: string;
    rollNo: string;
    seatCode: string;
  }
  const benchesMap = new Map<number, { left?: BenchCandidate; right?: BenchCandidate }>();
  for (const s of seats) {
    const bNum = parseInt(s.plan.deskNumber, 10) || 1;
    if (!benchesMap.has(bNum)) benchesMap.set(bNum, {});
    const entry = benchesMap.get(bNum)!;
    const isLeft = s.plan.seatLabel.endsWith('-L');
    const candObj = {
      studentName: `${s.studentFirstName} ${s.studentLastName}`,
      className: s.className || 'Class',
      rollNo: s.studentRollNo || '—',
      seatCode: s.plan.seatLabel,
    };
    if (isLeft) entry.left = candObj;
    else entry.right = candObj;
  }

  const benchesList = Array.from(benchesMap.entries()).map(([bNum, data]) => ({
    benchNumber: bNum,
    left: data.left || { studentName: 'Vacant', className: '—', rollNo: '—', seatCode: '—' },
    right: data.right,
  }));

  const pdfBytes = await generateExamSeatingChartPdf({
    school: {
      name: school?.name || 'The Heritage Academy',
      address: 'Vasant Kunj Educational Area, New Delhi 110070',
      contact: '+91 11 2618 4500 | academic@heritage.edu.in',
      board: 'CBSE Affiliated',
    },
    examName: exam?.name || 'Term Assessments 2026',
    roomNumber,
    date: exam?.startDate || '2026-09-15',
    session: 'Morning (09:30 AM - 12:30 PM)',
    chiefInvigilator: 'Dr. Amit Verma',
    assistantInvigilator: 'Ms. Pooja Gupta',
    benches: benchesList.length > 0 ? benchesList : [
      {
        benchNumber: 1,
        left: { studentName: 'Aarav Sharma', className: 'Class 9', rollNo: '0901', seatCode: `${roomNumber}-B01-L` },
        right: { studentName: 'Chetan Bhagat', className: 'Class 11', rollNo: '1101', seatCode: `${roomNumber}-B01-R` },
      },
    ],
  });

  return new Response(pdfBytes as unknown as BodyInit, {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="SeatingChart_${roomNumber}.pdf"`,
    },
  });
});

// ============================================================================
// 3. INVIGILATION ROSTER & BUNDLE LOGISTICS
// ============================================================================

examLogisticsRouter.post('/invigilation/generate', requireAuth, async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);
  const { examId } = await c.req.json();
  const now = new Date().toISOString();

  const sheets = await db.select().from(examDateSheets).where(and(eq(examDateSheets.schoolId, schoolId), eq(examDateSheets.examId, examId))).all();
  const staffRows = await db.select().from(staff).where(eq(staff.schoolId, schoolId)).all();

  const rooms = ['Room 201', 'Room 202', 'Room 203', 'Room 204'];
  const slots: InvigilationSlot[] = [];

  for (const sheet of sheets) {
    for (const r of rooms) {
      slots.push({
        examId,
        examDate: sheet.examDate,
        session: 'morning',
        subjectId: sheet.subjectId,
        roomNumber: r,
      });
    }
  }

  const faculty: FacultyInvigilator[] = staffRows.map((st) => ({
    teacherId: st.id,
    teacherName: `${st.firstName} ${st.lastName}`,
    taughtSubjectIds: [sheets[0]?.subjectId || 'sub_demo'], // Teaching first subject
  }));

  const { roster } = generateInvigilationRoster(slots, faculty);

  // Clear previous and persist
  await db.delete(examInvigilationRosters).where(and(eq(examInvigilationRosters.schoolId, schoolId), eq(examInvigilationRosters.examId, examId)));

  for (const r of roster) {
    await db.insert(examInvigilationRosters).values({
      id: `inv_${generateRandomHex(8)}`,
      schoolId,
      examId,
      examDate: r.examDate,
      session: r.session,
      roomNumber: r.roomNumber,
      teacherId: r.teacherId,
      role: r.role,
      honorariumPaise: 50000,
      attendanceStatus: 'scheduled',
      createdAt: now,
    });
  }

  return c.json({ success: true, totalDutiesAssigned: roster.length });
});

examLogisticsRouter.get('/invigilation/:examId', requireAuth, async (c) => {
  const schoolId = c.get('schoolId');
  const examId = c.req.param('examId');
  const db = drizzle(c.env.DB);

  const rosters = await db
    .select({
      roster: examInvigilationRosters,
      teacherFirstName: staff.firstName,
      teacherLastName: staff.lastName,
    })
    .from(examInvigilationRosters)
    .leftJoin(staff, eq(examInvigilationRosters.teacherId, staff.id))
    .where(and(eq(examInvigilationRosters.schoolId, schoolId), eq(examInvigilationRosters.examId, examId)))
    .orderBy(desc(examInvigilationRosters.examDate));

  return c.json({ rosters });
});

examLogisticsRouter.get('/bundles/:examId', requireAuth, async (c) => {
  const schoolId = c.get('schoolId');
  const examId = c.req.param('examId');
  const db = drizzle(c.env.DB);

  const bundles = await db
    .select()
    .from(examBundleLogistics)
    .where(and(eq(examBundleLogistics.schoolId, schoolId), eq(examBundleLogistics.examId, examId)))
    .orderBy(desc(examBundleLogistics.createdAt));

  return c.json({ bundles });
});

examLogisticsRouter.put('/bundles/:id/status', requireAuth, async (c) => {
  const schoolId = c.get('schoolId');
  const id = c.req.param('id');
  const { status, answerSheetsReceived } = await c.req.json();
  const db = drizzle(c.env.DB);

  await db
    .update(examBundleLogistics)
    .set({
      status,
      answerSheetsReceived: answerSheetsReceived ? Number(answerSheetsReceived) : undefined,
    })
    .where(and(eq(examBundleLogistics.schoolId, schoolId), eq(examBundleLogistics.id, id)));

  return c.json({ message: 'Bundle custody status updated' });
});
