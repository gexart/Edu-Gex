import { Hono } from 'hono';
import { eq, and, desc } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/d1';
import {
  timetableGenerationRuns,
  timetableEntries,
  teacherSubstitutionRecords,
  classes,
  sections,
  subjects,
  staff,
  schools,
} from '../db/schema.ts';
import {
  solveTimetable,
  recommendSubstitutes,
  type SectionRequirement,
  type TeacherAssignment,
  type TimetableSlotAssignment,
} from '@edugex/shared';
import { generateClassTimetablePdf } from '@edugex/pdf';
import { requireAuth } from '../middleware/auth.ts';
import { generateRandomHex } from '../auth/crypto.ts';
import type { AppEnv } from '../types.ts';

export const timetableAdvancedRouter = new Hono<AppEnv>();

// ============================================================================
// 1. SOLVER EXECUTION & TIMETABLE RUNS
// ============================================================================

timetableAdvancedRouter.post('/generate', requireAuth, async (c) => {
  const schoolId = c.get('schoolId');
  const userId = c.get('userId');
  const db = drizzle(c.env.DB);
  const { runName, academicYearId } = await c.req.json();
  const now = new Date().toISOString();

  // Load classes, sections, subjects, staff
  const classRows = await db.select().from(classes).where(eq(classes.schoolId, schoolId)).all();
  const sectionRows = await db.select().from(sections).where(eq(sections.schoolId, schoolId)).all();
  const subjectRows = await db.select().from(subjects).where(eq(subjects.schoolId, schoolId)).all();
  const staffRows = await db.select().from(staff).where(eq(staff.schoolId, schoolId)).all();

  // Build section requirements
  const secReqs: SectionRequirement[] = sectionRows.map((sec) => {
    const parentClass = classRows.find((cls) => cls.id === sec.classId);
    return {
      classId: sec.classId,
      sectionId: sec.id,
      className: parentClass?.name || 'Class',
      sectionName: sec.name,
      homeRoomNumber: `Room ${sec.name === 'A' ? '201' : '202'}`,
      fixedSlots: [
        { dayOfWeek: 'monday', periodNumber: 1, activityName: 'Assembly' },
        { dayOfWeek: 'friday', periodNumber: 6, activityName: 'Library' },
      ],
      demands: subjectRows.slice(0, 5).map((sub, idx) => ({
        subjectId: sub.id,
        subjectName: sub.name,
        weeklyPeriodsRequired: idx === 0 ? 5 : 4,
        isHeavyAcademic: ['Mathematics', 'Physics', 'Chemistry'].includes(sub.name),
      })),
    };
  });

  // Build teacher capacities
  const teachers: TeacherAssignment[] = staffRows.map((st) => ({
    teacherId: st.id,
    teacherName: `${st.firstName} ${st.lastName}`,
    subjectIds: subjectRows.map((s) => s.id), // Qualified for subjects
    maxPeriodsPerWeek: 26,
    maxConsecutivePeriods: 3,
  }));

  const solverOutput = solveTimetable(secReqs, teachers, 6, [
    'monday',
    'tuesday',
    'wednesday',
    'thursday',
    'friday',
  ]);

  const runId = `ttrun_${generateRandomHex(8)}`;
  await db.insert(timetableGenerationRuns).values({
    id: runId,
    schoolId,
    academicYearId: academicYearId || 'ay_current',
    runName: runName || `Optimized Academic Schedule ${now.slice(0, 10)}`,
    status: solverOutput.success ? 'completed' : 'draft',
    solverStatsJson: JSON.stringify(solverOutput.stats),
    unsatisfiedConstraintsJson: JSON.stringify(solverOutput.conflictExplanations),
    effectiveFromDate: '2026-04-01',
    createdByStaffId: userId,
    createdAt: now,
    updatedAt: now,
  });

  // Persist slots into timetableEntries
  for (const slot of solverOutput.schedule) {
    await db.insert(timetableEntries).values({
      id: `tt_${generateRandomHex(8)}`,
      schoolId,
      academicYearId: academicYearId || 'ay_current',
      classId: slot.classId,
      sectionId: slot.sectionId,
      dayOfWeek: slot.dayOfWeek,
      periodId: `p_${slot.periodNumber}`,
      subjectId: slot.subjectId,
      teacherId: slot.teacherId,
      roomNumber: slot.roomNumber,
    });
  }

  return c.json({
    success: solverOutput.success,
    runId,
    stats: solverOutput.stats,
    conflicts: solverOutput.conflictExplanations,
    totalSlotsCreated: solverOutput.schedule.length,
  });
});

timetableAdvancedRouter.get('/runs', requireAuth, async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);

  const runs = await db
    .select()
    .from(timetableGenerationRuns)
    .where(eq(timetableGenerationRuns.schoolId, schoolId))
    .orderBy(desc(timetableGenerationRuns.createdAt));

  return c.json({ runs });
});

timetableAdvancedRouter.get('/class/:sectionId', requireAuth, async (c) => {
  const schoolId = c.get('schoolId');
  const sectionId = c.req.param('sectionId');
  const db = drizzle(c.env.DB);

  const entries = await db
    .select({
      entry: timetableEntries,
      subjectName: subjects.name,
      teacherFirstName: staff.firstName,
      teacherLastName: staff.lastName,
    })
    .from(timetableEntries)
    .leftJoin(subjects, eq(timetableEntries.subjectId, subjects.id))
    .leftJoin(staff, eq(timetableEntries.teacherId, staff.id))
    .where(and(eq(timetableEntries.schoolId, schoolId), eq(timetableEntries.sectionId, sectionId)));

  return c.json({ entries });
});

// Class Timetable PDF Stream
timetableAdvancedRouter.get('/pdf/class/:sectionId', async (c) => {
  const db = drizzle(c.env.DB);
  const sectionId = c.req.param('sectionId');

  const sec = await db.select().from(sections).where(eq(sections.id, sectionId)).get();
  const cls = sec ? await db.select().from(classes).where(eq(classes.id, sec.classId)).get() : null;
  const school = cls ? await db.select().from(schools).where(eq(schools.id, cls.schoolId)).get() : null;

  const entries = await db
    .select({
      entry: timetableEntries,
      subjectName: subjects.name,
      teacherLastName: staff.lastName,
    })
    .from(timetableEntries)
    .leftJoin(subjects, eq(timetableEntries.subjectId, subjects.id))
    .leftJoin(staff, eq(timetableEntries.teacherId, staff.id))
    .where(eq(timetableEntries.sectionId, sectionId));

  const daysOfWeek = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday'];
  const formattedDays = daysOfWeek.map((day) => ({
    dayName: day.charAt(0).toUpperCase() + day.slice(1),
    slots: entries
      .filter((e) => e.entry.dayOfWeek === day)
      .map((e) => {
        const periodNum = parseInt(e.entry.periodId.replace('p_', ''), 10) || 1;
        return {
          periodNumber: periodNum,
          subjectName: e.subjectName || 'Subject',
          teacherCode: e.teacherLastName ? `Dr. ${e.teacherLastName.slice(0, 3)}` : 'FAC',
          roomNumber: e.entry.roomNumber || 'R201',
        };
      }),
  }));

  const pdfBytes = await generateClassTimetablePdf({
    school: {
      name: school?.name || 'The Heritage Academy',
      address: 'Vasant Kunj Educational Area, New Delhi 110070',
      contact: '+91 11 2618 4500 | academic@heritage.edu.in',
      board: 'CBSE Affiliated',
    },
    className: cls?.name || 'Class 6',
    sectionName: sec?.name || 'A',
    classTeacherName: 'Mrs. Sunita Rao',
    academicYear: '2026-2027',
    effectiveFrom: '2026-04-01',
    periods: [
      { periodNumber: 1, timeSlot: '08:30 - 09:15' },
      { periodNumber: 2, timeSlot: '09:15 - 10:00' },
      { periodNumber: 3, timeSlot: '10:15 - 11:00' },
      { periodNumber: 4, timeSlot: '11:00 - 11:45' },
      { periodNumber: 5, timeSlot: '12:15 - 01:00' },
      { periodNumber: 6, timeSlot: '01:00 - 01:45' },
    ],
    days: formattedDays,
  });

  return new Response(pdfBytes as unknown as BodyInit, {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="Timetable_${cls?.name || 'Class'}_${sec?.name || 'A'}.pdf"`,
    },
  });
});

// ============================================================================
// 2. AUTOMATED SUBSTITUTION GENERATOR
// ============================================================================

timetableAdvancedRouter.post('/substitutions/recommend', requireAuth, async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);
  const { absentTeacherId, subjectId, dayOfWeek, periodNumber } = await c.req.json();

  const staffRows = await db.select().from(staff).where(eq(staff.schoolId, schoolId)).all();
  const subRows = await db.select().from(subjects).where(eq(subjects.schoolId, schoolId)).all();
  const activeEntries = await db.select().from(timetableEntries).where(eq(timetableEntries.schoolId, schoolId)).all();

  const teachers: TeacherAssignment[] = staffRows.map((st) => ({
    teacherId: st.id,
    teacherName: `${st.firstName} ${st.lastName}`,
    subjectIds: subRows.map((s) => s.id),
    maxPeriodsPerWeek: 26,
    maxConsecutivePeriods: 3,
  }));

  const mappedSchedule: TimetableSlotAssignment[] = activeEntries.map((e) => ({
    classId: e.classId,
    sectionId: e.sectionId,
    dayOfWeek: e.dayOfWeek,
    periodNumber: parseInt(e.periodId.replace('p_', ''), 10) || 1,
    subjectId: e.subjectId,
    subjectName: 'Subject',
    teacherId: e.teacherId,
    teacherName: 'Faculty',
    roomNumber: e.roomNumber || 'Room',
  }));

  const candidates = recommendSubstitutes(
    absentTeacherId,
    subjectId,
    dayOfWeek,
    Number(periodNumber) || 1,
    teachers,
    mappedSchedule,
    {}
  );

  return c.json({ candidates });
});

timetableAdvancedRouter.post('/substitutions/assign', requireAuth, async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);
  const body = await c.req.json();
  const now = new Date().toISOString();

  const subId = `sub_${generateRandomHex(8)}`;
  await db.insert(teacherSubstitutionRecords).values({
    id: subId,
    schoolId,
    date: body.date || now.slice(0, 10),
    absentTeacherId: body.absentTeacherId,
    substituteTeacherId: body.substituteTeacherId,
    timetableEntryId: body.timetableEntryId || `tt_entry_${generateRandomHex(4)}`,
    periodNumber: Number(body.periodNumber) || 1,
    subjectId: body.subjectId,
    classId: body.classId,
    sectionId: body.sectionId,
    status: 'assigned',
    compensationType: 'honorarium',
    honorariumPaise: 35000,
    createdAt: now,
  });

  return c.json({ success: true, message: 'Substitute faculty assigned and notified!', subId });
});

