import { Hono } from 'hono';
import { eq, and, like, or, sql, desc } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/d1';
import {
  enquirySchema,
  enquiryStatusUpdateSchema,
  admissionApplicationSchema,
  assessmentScheduleSchema,
  convertToStudentSchema,
} from '@edugex/shared';
import {
  admissionsEnquiries,
  admissionsApplications,
  admissionsAssessments,
  students,
  guardians,
  studentGuardians,
  classes,
} from '../db/schema.ts';
import { requireAuth, requirePermission } from '../middleware/auth.ts';
import { logAuditEvent } from '../middleware/audit.ts';
import { generateRandomHex } from '../auth/crypto.ts';

import type { AppEnv } from '../types.ts';

export const admissionsRouter = new Hono<AppEnv>();

admissionsRouter.use('*', requireAuth());

/**
 * GET /api/admissions/enquiries
 */
admissionsRouter.get('/enquiries', requirePermission('admissions', 'read'), async (c) => {
  const schoolId = c.get('schoolId');
  const status = c.req.query('status');
  const search = c.req.query('search')?.trim();
  const page = Math.max(1, parseInt(c.req.query('page') ?? '1', 10));
  const limit = Math.min(100, Math.max(1, parseInt(c.req.query('limit') ?? '20', 10)));
  const offset = (page - 1) * limit;

  const db = drizzle(c.env.DB);
  const conditions = [eq(admissionsEnquiries.schoolId, schoolId)];

  if (status && status !== 'all') {
    conditions.push(eq(admissionsEnquiries.status, status));
  }
  if (search) {
    const pattern = `%${search}%`;
    conditions.push(
      or(
        like(admissionsEnquiries.studentName, pattern),
        like(admissionsEnquiries.parentName, pattern),
        like(admissionsEnquiries.phone, pattern)
      )!
    );
  }

  const whereClause = and(...conditions);
  const countRes = await db.select({ count: sql<number>`count(*)` }).from(admissionsEnquiries).where(whereClause);
  const total = Number(countRes[0]?.count ?? 0);

  const items = await db
    .select({
      enquiry: admissionsEnquiries,
      seekingClassName: classes.name,
    })
    .from(admissionsEnquiries)
    .leftJoin(classes, eq(admissionsEnquiries.seekingClassId, classes.id))
    .where(whereClause)
    .orderBy(desc(admissionsEnquiries.createdAt))
    .limit(limit)
    .offset(offset);

  return c.json({
    items: items.map((i) => ({
      ...i.enquiry,
      seekingClassName: i.seekingClassName,
    })),
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  });
});

/**
 * POST /api/admissions/enquiries
 */
admissionsRouter.post('/enquiries', requirePermission('admissions', 'create'), async (c) => {
  const schoolId = c.get('schoolId');
  const body = await c.req.json();
  const parseResult = enquirySchema.safeParse(body);
  if (!parseResult.success) {
    return c.json({ error: 'Validation failed', details: parseResult.error.format() }, 400);
  }

  const d = parseResult.data;
  const db = drizzle(c.env.DB);
  const id = `enq_${Date.now()}_${generateRandomHex(3)}`;
  const now = new Date().toISOString();

  await db.insert(admissionsEnquiries).values({
    id,
    schoolId,
    academicYearId: d.academicYearId,
    seekingClassId: d.seekingClassId,
    studentName: d.studentName,
    parentName: d.parentName,
    phone: d.phone,
    email: d.email ?? null,
    source: d.source,
    status: 'new',
    notes: d.notes ?? null,
    createdAt: now,
    updatedAt: now,
  });

  await logAuditEvent(c, {
    action: 'create_enquiry',
    resource: 'admissions',
    resourceId: id,
    newValues: { studentName: d.studentName, phone: d.phone },
  });

  return c.json({ success: true, id }, 201);
});

/**
 * PUT /api/admissions/enquiries/:id/status
 */
admissionsRouter.put('/enquiries/:id/status', requirePermission('admissions', 'update'), async (c) => {
  const schoolId = c.get('schoolId');
  const id = c.req.param('id');
  const body = await c.req.json();
  const parseResult = enquiryStatusUpdateSchema.safeParse(body);
  if (!parseResult.success) return c.json({ error: 'Validation failed' }, 400);

  const db = drizzle(c.env.DB);
  await db
    .update(admissionsEnquiries)
    .set({
      status: parseResult.data.status,
      notes: parseResult.data.notes ?? undefined,
      followUpDate: parseResult.data.followUpDate ?? undefined,
      updatedAt: new Date().toISOString(),
    })
    .where(and(eq(admissionsEnquiries.schoolId, schoolId), eq(admissionsEnquiries.id, id)));

  return c.json({ success: true, message: 'Enquiry status updated' });
});

/**
 * GET /api/admissions/applications
 */
admissionsRouter.get('/applications', requirePermission('admissions', 'read'), async (c) => {
  const schoolId = c.get('schoolId');
  const status = c.req.query('status');
  const seekingClassId = c.req.query('seekingClassId');
  const page = Math.max(1, parseInt(c.req.query('page') ?? '1', 10));
  const limit = Math.min(100, Math.max(1, parseInt(c.req.query('limit') ?? '20', 10)));
  const offset = (page - 1) * limit;

  const db = drizzle(c.env.DB);
  const conditions = [eq(admissionsApplications.schoolId, schoolId)];
  if (status && status !== 'all') {
    conditions.push(eq(admissionsApplications.status, status));
  }
  if (seekingClassId) {
    conditions.push(eq(admissionsApplications.seekingClassId, seekingClassId));
  }

  const whereClause = and(...conditions);
  const countRes = await db.select({ count: sql<number>`count(*)` }).from(admissionsApplications).where(whereClause);
  const total = Number(countRes[0]?.count ?? 0);

  const items = await db
    .select({
      app: admissionsApplications,
      seekingClassName: classes.name,
    })
    .from(admissionsApplications)
    .leftJoin(classes, eq(admissionsApplications.seekingClassId, classes.id))
    .where(whereClause)
    .orderBy(desc(admissionsApplications.createdAt))
    .limit(limit)
    .offset(offset);

  return c.json({
    items: items.map((i) => ({
      ...i.app,
      seekingClassName: i.seekingClassName,
      residentialAddress: JSON.parse(i.app.residentialAddressJson),
    })),
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  });
});

/**
 * GET /api/admissions/applications/:id
 */
admissionsRouter.get('/applications/:id', requirePermission('admissions', 'read'), async (c) => {
  const schoolId = c.get('schoolId');
  const id = c.req.param('id');
  const db = drizzle(c.env.DB);

  const found = await db
    .select({
      app: admissionsApplications,
      seekingClassName: classes.name,
    })
    .from(admissionsApplications)
    .leftJoin(classes, eq(admissionsApplications.seekingClassId, classes.id))
    .where(and(eq(admissionsApplications.schoolId, schoolId), eq(admissionsApplications.id, id)))
    .limit(1);

  if (!found[0]) return c.json({ error: 'Application not found' }, 404);

  const app = found[0].app;
  const assessments = await db
    .select()
    .from(admissionsAssessments)
    .where(and(eq(admissionsAssessments.schoolId, schoolId), eq(admissionsAssessments.applicationId, id)));

  return c.json({
    ...app,
    seekingClassName: found[0].seekingClassName,
    residentialAddress: JSON.parse(app.residentialAddressJson),
    assessments,
  });
});

/**
 * POST /api/admissions/applications
 */
admissionsRouter.post('/applications', requirePermission('admissions', 'create'), async (c) => {
  const schoolId = c.get('schoolId');
  const body = await c.req.json();
  const parseResult = admissionApplicationSchema.safeParse(body);
  if (!parseResult.success) {
    return c.json({ error: 'Validation failed', details: parseResult.error.format() }, 400);
  }

  const d = parseResult.data;
  const db = drizzle(c.env.DB);
  const id = `app_${Date.now()}_${generateRandomHex(3)}`;

  await db.insert(admissionsApplications).values({
    id,
    schoolId,
    enquiryId: d.enquiryId ?? null,
    academicYearId: d.academicYearId,
    seekingClassId: d.seekingClassId,
    applicantFirstName: d.applicantFirstName,
    applicantLastName: d.applicantLastName,
    dob: d.dob,
    gender: d.gender,
    fatherName: d.fatherName,
    fatherPhone: d.fatherPhone,
    fatherEmail: d.fatherEmail ?? null,
    motherName: d.motherName,
    motherPhone: d.motherPhone ?? null,
    residentialAddressJson: JSON.stringify(d.residentialAddress),
    previousSchoolName: d.previousSchoolName ?? null,
    previousClassPassed: d.previousClassPassed ?? null,
    checklistBirthCert: d.checklistBirthCertificate,
    checklistMarksheet: d.checklistPreviousMarksheet,
    checklistTc: d.checklistTransferCertificate,
    checklistAadhaar: d.checklistAadhaarCard,
    checklistPhoto: d.checklistPhoto,
    status: d.status,
    notes: d.notes ?? null,
    createdAt: new Date().toISOString(),
  });

  return c.json({ success: true, id }, 201);
});

/**
 * POST /api/admissions/applications/:id/assessments
 * Schedule or update test/interview
 */
admissionsRouter.post('/applications/:id/assessments', requirePermission('admissions', 'update'), async (c) => {
  const schoolId = c.get('schoolId');
  const applicationId = c.req.param('id');
  const body = await c.req.json();
  const parseResult = assessmentScheduleSchema.safeParse({ ...body, applicationId });
  if (!parseResult.success) {
    return c.json({ error: 'Validation failed', details: parseResult.error.format() }, 400);
  }

  const d = parseResult.data;
  const db = drizzle(c.env.DB);
  const id = `asm_${Date.now()}_${generateRandomHex(3)}`;

  await db.insert(admissionsAssessments).values({
    id,
    schoolId,
    applicationId,
    scheduledAt: d.scheduledAt,
    interviewerId: d.interviewerId ?? null,
    venue: d.venue,
    score: d.score ?? null,
    remarks: d.remarks ?? null,
    recommendation: d.recommendation,
    createdAt: new Date().toISOString(),
  });

  return c.json({ success: true, id }, 201);
});

/**
 * POST /api/admissions/convert-to-student
 * One-click conversion of an application into Student and Guardian master records
 */
admissionsRouter.post('/convert-to-student', requirePermission('students', 'create'), async (c) => {
  const schoolId = c.get('schoolId');
  const body = await c.req.json();
  const parseResult = convertToStudentSchema.safeParse(body);
  if (!parseResult.success) {
    return c.json({ error: 'Validation failed', details: parseResult.error.format() }, 400);
  }

  const { applicationId, classId, sectionId, academicYearId, admissionNo, rollNo, houseId } = parseResult.data;
  const db = drizzle(c.env.DB);

  // 1. Fetch Application
  const appFound = await db
    .select()
    .from(admissionsApplications)
    .where(and(eq(admissionsApplications.schoolId, schoolId), eq(admissionsApplications.id, applicationId)))
    .limit(1);

  if (!appFound[0]) return c.json({ error: 'Application not found' }, 404);
  const app = appFound[0];

  // 2. Insert Student Record
  const studentId = `stu_${Date.now()}_${generateRandomHex(4)}`;
  const now = new Date().toISOString();

  await db.insert(students).values({
    id: studentId,
    schoolId,
    admissionNo,
    rollNo: rollNo ?? null,
    firstName: app.applicantFirstName,
    lastName: app.applicantLastName,
    dob: app.dob,
    gender: app.gender,
    classId,
    sectionId,
    academicYearId,
    houseId: houseId ?? null,
    addressJson: app.residentialAddressJson,
    previousSchoolJson: app.previousSchoolName
      ? JSON.stringify({ schoolName: app.previousSchoolName, lastClassPassed: app.previousClassPassed })
      : null,
    status: 'active',
    createdAt: now,
    updatedAt: now,
  });

  // 3. Create Father Guardian Record & Link
  const fatherGuardianId = `grd_${Date.now()}_1`;
  await db.insert(guardians).values({
    id: fatherGuardianId,
    schoolId,
    name: app.fatherName,
    relation: 'father',
    phone: app.fatherPhone,
    email: app.fatherEmail ?? null,
    addressJson: app.residentialAddressJson,
    createdAt: now,
  });

  await db.insert(studentGuardians).values({
    id: `sg_${Date.now()}_1`,
    schoolId,
    studentId,
    guardianId: fatherGuardianId,
    isPrimary: true,
    isEmergencyContact: true,
  });

  // 4. Update Application status to converted
  await db
    .update(admissionsApplications)
    .set({ status: 'converted' })
    .where(eq(admissionsApplications.id, applicationId));

  // 5. Audit Log
  await logAuditEvent(c, {
    action: 'convert_admission_to_student',
    resource: 'students',
    resourceId: studentId,
    newValues: { admissionNo, name: `${app.applicantFirstName} ${app.applicantLastName}` },
  });

  return c.json({
    success: true,
    studentId,
    admissionNo,
    message: 'Application converted to student successfully',
  });
});