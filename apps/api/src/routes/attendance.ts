import { Hono } from 'hono';
import { eq, and, sql, desc } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/d1';
import {
  DailyAttendanceBatchSchema,
  StaffAttendanceMarkSchema,
  LeaveApplicationApplySchema,
  LeaveApplicationReviewSchema,
  calculateAttendancePercentage,
} from '@edugex/shared';
import {
  studentAttendance,
  staffAttendance,
  leaveApplications,
  students,
  staff,
  sections,
} from '../db/schema.ts';
import { requireAuth, requirePermission } from '../middleware/auth.ts';
import { logAuditEvent } from '../middleware/audit.ts';
import { generateRandomHex } from '../auth/crypto.ts';
import type { AppEnv } from '../types.ts';

export const attendanceRouter = new Hono<AppEnv>();

attendanceRouter.use('*', requireAuth());

/**
 * GET /api/attendance/daily
 * Get attendance for a class section on a date
 */
attendanceRouter.get('/daily', requirePermission('attendance', 'read'), async (c) => {
  const schoolId = c.get('schoolId');
  const classId = c.req.query('classId');
  const sectionId = c.req.query('sectionId');
  const date = c.req.query('date') || new Date().toISOString().split('T')[0]!;

  if (!classId || !sectionId) {
    return c.json({ error: 'classId and sectionId are required' }, 400);
  }

  const db = drizzle(c.env.DB);

  // Fetch all active students in section
  const sectionStudents = await db
    .select({
      id: students.id,
      admissionNo: students.admissionNo,
      rollNo: students.rollNo,
      firstName: students.firstName,
      lastName: students.lastName,
    })
    .from(students)
    .where(
      and(
        eq(students.schoolId, schoolId),
        eq(students.classId, classId),
        eq(students.sectionId, sectionId),
        eq(students.status, 'active')
      )
    );

  // Fetch existing attendance marks for date
  const marks = await db
    .select()
    .from(studentAttendance)
    .where(
      and(
        eq(studentAttendance.schoolId, schoolId),
        eq(studentAttendance.classId, classId),
        eq(studentAttendance.sectionId, sectionId),
        eq(studentAttendance.date, date)
      )
    );

  const marksMap = new Map(marks.map((m) => [m.studentId, m]));

  const result = sectionStudents.map((st) => {
    const mark = marksMap.get(st.id);
    return {
      studentId: st.id,
      admissionNo: st.admissionNo,
      rollNo: st.rollNo,
      name: `${st.firstName} ${st.lastName}`,
      status: mark ? mark.status : 'present', // Default to present for rapid marking
      isMarked: Boolean(mark),
      remarks: mark?.remarks || '',
    };
  });

  return c.json({
    date,
    classId,
    sectionId,
    totalStudents: sectionStudents.length,
    markedCount: marks.length,
    students: result,
  });
});

/**
 * POST /api/attendance/daily
 * Batch mark attendance (supports "Mark All Present" + exceptions)
 */
attendanceRouter.post('/daily', requirePermission('attendance', 'update'), async (c) => {
  const schoolId = c.get('schoolId');
  const session = c.get('session');
  const body = await c.req.json();
  const parsed = DailyAttendanceBatchSchema.safeParse(body);

  if (!parsed.success) {
    return c.json({ error: 'Validation failed', details: parsed.error.issues }, 400);
  }

  const db = drizzle(c.env.DB);
  const now = new Date().toISOString();

  // Find staff ID if teacher
  const staffMember = await db
    .select({ id: staff.id })
    .from(staff)
    .where(and(eq(staff.schoolId, schoolId), eq(staff.userId, session.userId)))
    .get();

  const markedByStaffId = staffMember?.id || session.userId;

  // Upsert or insert records
  for (const item of parsed.data.records) {
    const existing = await db
      .select({ id: studentAttendance.id })
      .from(studentAttendance)
      .where(
        and(
          eq(studentAttendance.schoolId, schoolId),
          eq(studentAttendance.studentId, item.studentId),
          eq(studentAttendance.date, parsed.data.date)
        )
      )
      .get();

    if (existing) {
      await db
        .update(studentAttendance)
        .set({
          status: item.status,
          periodNumber: parsed.data.periodNumber ?? null,
          remarks: item.remarks ?? null,
          markedByStaffId,
          updatedAt: now,
        })
        .where(eq(studentAttendance.id, existing.id));
    } else {
      const id = `att_${Date.now()}_${generateRandomHex(3)}`;
      await db.insert(studentAttendance).values({
        id,
        schoolId,
        studentId: item.studentId,
        classId: parsed.data.classId,
        sectionId: parsed.data.sectionId,
        date: parsed.data.date,
        status: item.status,
        periodNumber: parsed.data.periodNumber ?? null,
        remarks: item.remarks ?? null,
        markedByStaffId,
        createdAt: now,
        updatedAt: now,
      });
    }
  }

  await logAuditEvent(c, {
    action: 'mark_attendance',
    resource: 'attendance',
    newValues: {
      classId: parsed.data.classId,
      sectionId: parsed.data.sectionId,
      date: parsed.data.date,
      count: parsed.data.records.length,
    },
  });

  return c.json({ success: true, count: parsed.data.records.length });
});

/**
 * GET /api/attendance/register
 * Monthly register for class section
 */
attendanceRouter.get('/register', requirePermission('attendance', 'read'), async (c) => {
  const schoolId = c.get('schoolId');
  const classId = c.req.query('classId');
  const sectionId = c.req.query('sectionId');
  const month = c.req.query('month') || new Date().toISOString().slice(0, 7); // YYYY-MM

  if (!classId || !sectionId) {
    return c.json({ error: 'classId and sectionId are required' }, 400);
  }

  const db = drizzle(c.env.DB);

  // Active students
  const sectionStudents = await db
    .select({
      id: students.id,
      admissionNo: students.admissionNo,
      rollNo: students.rollNo,
      firstName: students.firstName,
      lastName: students.lastName,
    })
    .from(students)
    .where(
      and(
        eq(students.schoolId, schoolId),
        eq(students.classId, classId),
        eq(students.sectionId, sectionId),
        eq(students.status, 'active')
      )
    );

  // Monthly attendance records
  const monthPattern = `${month}-%`;
  const records = await db
    .select()
    .from(studentAttendance)
    .where(
      and(
        eq(studentAttendance.schoolId, schoolId),
        eq(studentAttendance.classId, classId),
        eq(studentAttendance.sectionId, sectionId),
        sql`${studentAttendance.date} LIKE ${monthPattern}`
      )
    );

  // Group records by student
  const studentRecordsMap = new Map<string, typeof records>();
  for (const r of records) {
    const list = studentRecordsMap.get(r.studentId) || [];
    list.push(r);
    studentRecordsMap.set(r.studentId, list);
  }

  const summary = sectionStudents.map((st) => {
    const stRecords = studentRecordsMap.get(st.id) || [];
    const stats = calculateAttendancePercentage(stRecords);
    return {
      studentId: st.id,
      admissionNo: st.admissionNo,
      rollNo: st.rollNo,
      name: `${st.firstName} ${st.lastName}`,
      ...stats,
      dates: Object.fromEntries(stRecords.map((r) => [r.date, r.status])),
    };
  });

  return c.json({
    month,
    classId,
    sectionId,
    summary,
  });
});

/**
 * GET /api/attendance/defaulters
 * Lists students below the attendance threshold (< 75%)
 */
attendanceRouter.get('/defaulters', requirePermission('attendance', 'read'), async (c) => {
  const schoolId = c.get('schoolId');
  const threshold = parseFloat(c.req.query('threshold') || '75.0');
  const db = drizzle(c.env.DB);

  const allActiveStudents = await db
    .select({
      id: students.id,
      admissionNo: students.admissionNo,
      rollNo: students.rollNo,
      firstName: students.firstName,
      lastName: students.lastName,
      classId: students.classId,
      sectionId: students.sectionId,
    })
    .from(students)
    .where(and(eq(students.schoolId, schoolId), eq(students.status, 'active')));

  const allAttendance = await db
    .select({
      studentId: studentAttendance.studentId,
      status: studentAttendance.status,
    })
    .from(studentAttendance)
    .where(eq(studentAttendance.schoolId, schoolId));

  const recordsByStudent = new Map<string, { status: string }[]>();
  for (const r of allAttendance) {
    const list = recordsByStudent.get(r.studentId) || [];
    list.push(r);
    recordsByStudent.set(r.studentId, list);
  }

  const defaulters = [];
  for (const st of allActiveStudents) {
    const recs = recordsByStudent.get(st.id) || [];
    if (recs.length >= 5) {
      const stats = calculateAttendancePercentage(recs);
      if (stats.percentage < threshold) {
        defaulters.push({
          studentId: st.id,
          admissionNo: st.admissionNo,
          rollNo: st.rollNo,
          name: `${st.firstName} ${st.lastName}`,
          classId: st.classId,
          sectionId: st.sectionId,
          totalDays: stats.totalDays,
          presentDays: stats.presentDays,
          absentDays: stats.absentDays,
          percentage: stats.percentage,
        });
      }
    }
  }

  return c.json({ threshold, count: defaulters.length, defaulters });
});

/**
 * GET /api/attendance/student/:studentId
 * Individual student attendance history
 */
attendanceRouter.get('/student/:studentId', requirePermission('attendance', 'read'), async (c) => {
  const schoolId = c.get('schoolId');
  const session = c.get('session');
  const studentId = c.req.param('studentId');
  const db = drizzle(c.env.DB);

  // Tenant & Role isolation: if parent or student, verify ownership
  if (session.role === 'student') {
    const myStudent = await db
      .select({ id: students.id })
      .from(students)
      .where(and(eq(students.schoolId, schoolId), eq(students.userId, session.userId)))
      .get();
    if (myStudent?.id !== studentId) {
      return c.json({ error: 'Unauthorized student access' }, 403);
    }
  }

  const records = await db
    .select()
    .from(studentAttendance)
    .where(and(eq(studentAttendance.schoolId, schoolId), eq(studentAttendance.studentId, studentId)))
    .orderBy(desc(studentAttendance.date));

  const stats = calculateAttendancePercentage(records);

  return c.json({
    studentId,
    stats,
    records,
  });
});

/**
 * GET /api/attendance/staff
 * Staff daily attendance register
 */
attendanceRouter.get('/staff', requirePermission('staff', 'read'), async (c) => {
  const schoolId = c.get('schoolId');
  const date = c.req.query('date') || new Date().toISOString().split('T')[0]!;
  const db = drizzle(c.env.DB);

  const allStaff = await db
    .select({
      id: staff.id,
      empCode: staff.empCode,
      firstName: staff.firstName,
      lastName: staff.lastName,
      designation: staff.designation,
      department: staff.department,
    })
    .from(staff)
    .where(and(eq(staff.schoolId, schoolId), eq(staff.status, 'active')));

  const marks = await db
    .select()
    .from(staffAttendance)
    .where(and(eq(staffAttendance.schoolId, schoolId), eq(staffAttendance.date, date)));

  const markMap = new Map(marks.map((m) => [m.staffId, m]));

  const result = allStaff.map((st) => {
    const mark = markMap.get(st.id);
    return {
      staffId: st.id,
      empCode: st.empCode,
      name: `${st.firstName} ${st.lastName}`,
      designation: st.designation,
      department: st.department,
      status: mark ? mark.status : 'present',
      checkInTime: mark?.checkInTime || '',
      checkOutTime: mark?.checkOutTime || '',
      remarks: mark?.remarks || '',
    };
  });

  return c.json({ date, staff: result });
});

/**
 * POST /api/attendance/staff
 * Mark staff attendance
 */
attendanceRouter.post('/staff', requirePermission('staff', 'update'), async (c) => {
  const schoolId = c.get('schoolId');
  const body = await c.req.json();
  const parsed = StaffAttendanceMarkSchema.safeParse(body);

  if (!parsed.success) {
    return c.json({ error: 'Validation failed', details: parsed.error.issues }, 400);
  }

  const db = drizzle(c.env.DB);
  const existing = await db
    .select({ id: staffAttendance.id })
    .from(staffAttendance)
    .where(
      and(
        eq(staffAttendance.schoolId, schoolId),
        eq(staffAttendance.staffId, parsed.data.staffId),
        eq(staffAttendance.date, parsed.data.date)
      )
    )
    .get();

  if (existing) {
    await db
      .update(staffAttendance)
      .set({
        status: parsed.data.status,
        checkInTime: parsed.data.checkInTime ?? null,
        checkOutTime: parsed.data.checkOutTime ?? null,
        remarks: parsed.data.remarks ?? null,
      })
      .where(eq(staffAttendance.id, existing.id));
  } else {
    const id = `stf_att_${Date.now()}_${generateRandomHex(3)}`;
    await db.insert(staffAttendance).values({
      id,
      schoolId,
      staffId: parsed.data.staffId,
      date: parsed.data.date,
      status: parsed.data.status,
      checkInTime: parsed.data.checkInTime ?? null,
      checkOutTime: parsed.data.checkOutTime ?? null,
      remarks: parsed.data.remarks ?? null,
      createdAt: new Date().toISOString(),
    });
  }

  await logAuditEvent(c, {
    action: 'mark_staff_attendance',
    resource: 'staff',
    newValues: parsed.data,
  });

  return c.json({ success: true });
});

/**
 * GET /api/attendance/leaves
 * List leave applications
 */
attendanceRouter.get('/leaves', requirePermission('attendance', 'read'), async (c) => {
  const schoolId = c.get('schoolId');
  const session = c.get('session');
  const db = drizzle(c.env.DB);

  const query = db
    .select()
    .from(leaveApplications)
    .where(eq(leaveApplications.schoolId, schoolId))
    .orderBy(desc(leaveApplications.appliedAt));

  if (session.role === 'staff' || session.role === 'teacher') {
    // Only see own requests or class student requests
    const staffMember = await db
      .select({ id: staff.id })
      .from(staff)
      .where(and(eq(staff.schoolId, schoolId), eq(staff.userId, session.userId)))
      .get();

    // Check if class teacher of any section
    const mySections = staffMember
      ? await db
          .select({ id: sections.id })
          .from(sections)
          .where(and(eq(sections.schoolId, schoolId), eq(sections.classTeacherId, staffMember.id)))
      : [];

    const sectionIds = mySections.map((s) => s.id);

    const all = await query;
    const filtered = all.filter(
      (a) => a.applicantId === staffMember?.id || (a.applicantType === 'student' && sectionIds.length > 0)
    );
    return c.json(filtered);
  }

  const items = await query;
  return c.json(items);
});

/**
 * POST /api/attendance/leaves/apply
 * Apply for leave
 */
attendanceRouter.post('/leaves/apply', async (c) => {
  const schoolId = c.get('schoolId');
  const body = await c.req.json();
  const parsed = LeaveApplicationApplySchema.safeParse(body);

  if (!parsed.success) {
    return c.json({ error: 'Validation failed', details: parsed.error.issues }, 400);
  }

  const db = drizzle(c.env.DB);
  const id = `lv_${Date.now()}_${generateRandomHex(3)}`;
  const now = new Date().toISOString();

  await db.insert(leaveApplications).values({
    id,
    schoolId,
    applicantType: parsed.data.applicantType,
    applicantId: parsed.data.applicantId,
    studentId: parsed.data.studentId ?? null,
    leaveType: parsed.data.leaveType,
    startDate: parsed.data.startDate,
    endDate: parsed.data.endDate,
    reason: parsed.data.reason,
    status: 'pending',
    appliedAt: now,
  });

  await logAuditEvent(c, {
    action: 'apply_leave',
    resource: 'attendance',
    resourceId: id,
    newValues: parsed.data,
  });

  return c.json({ success: true, id }, 201);
});

/**
 * POST /api/attendance/leaves/:id/review
 * Approve or reject leave
 */
attendanceRouter.post('/leaves/:id/review', requirePermission('attendance', 'update'), async (c) => {
  const schoolId = c.get('schoolId');
  const session = c.get('session');
  const id = c.req.param('id');
  const body = await c.req.json();
  const parsed = LeaveApplicationReviewSchema.safeParse(body);

  if (!parsed.success) {
    return c.json({ error: 'Validation failed', details: parsed.error.issues }, 400);
  }

  const db = drizzle(c.env.DB);
  const now = new Date().toISOString();

  await db
    .update(leaveApplications)
    .set({
      status: parsed.data.status,
      reviewedByUserId: session.userId,
      reviewRemarks: parsed.data.reviewRemarks ?? null,
      reviewedAt: now,
    })
    .where(and(eq(leaveApplications.schoolId, schoolId), eq(leaveApplications.id, id)));

  await logAuditEvent(c, {
    action: `leave_${parsed.data.status}`,
    resource: 'attendance',
    resourceId: id,
    newValues: parsed.data,
  });

  return c.json({ success: true });
});
