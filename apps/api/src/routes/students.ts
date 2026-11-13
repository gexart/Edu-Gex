import { Hono } from 'hono';
import { eq, and, like, or, sql, desc, asc } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/d1';
import {
  studentMasterSchema,
  siblingLinkSchema,
  studentGuardianLinkSchema,
} from '@edugex/shared';
import {
  students,
  studentGuardians,
  guardians,
  studentSiblings,
  studentDocuments,
  classes,
  sections,
  houses,
} from '../db/schema.ts';
import { requireAuth, requirePermission } from '../middleware/auth.ts';
import { logAuditEvent } from '../middleware/audit.ts';
import { generateRandomHex } from '../auth/crypto.ts';

import type { AppEnv } from '../types.ts';

export const studentsRouter = new Hono<AppEnv>();

studentsRouter.use('*', requireAuth());

/**
 * GET /api/students
 * List with server-side pagination, sorting, filtering
 */
studentsRouter.get('/', requirePermission('students', 'read'), async (c) => {
  const schoolId = c.get('schoolId');
  const page = Math.max(1, parseInt(c.req.query('page') ?? '1', 10));
  const limit = Math.min(100, Math.max(1, parseInt(c.req.query('limit') ?? '20', 10)));
  const offset = (page - 1) * limit;

  const search = c.req.query('search')?.trim();
  const classId = c.req.query('classId');
  const sectionId = c.req.query('sectionId');
  const status = c.req.query('status') ?? 'active';
  const sortBy = c.req.query('sortBy') ?? 'name';
  const sortOrder = c.req.query('sortOrder') === 'desc' ? 'desc' : 'asc';

  const db = drizzle(c.env.DB);

  // Build filter conditions
  const conditions = [eq(students.schoolId, schoolId)];
  if (status && status !== 'all') {
    conditions.push(eq(students.status, status));
  }
  if (classId) {
    conditions.push(eq(students.classId, classId));
  }
  if (sectionId) {
    conditions.push(eq(students.sectionId, sectionId));
  }
  if (search) {
    const pattern = `%${search}%`;
    conditions.push(
      or(
        like(students.firstName, pattern),
        like(students.lastName, pattern),
        like(students.admissionNo, pattern),
        like(students.rollNo, pattern)
      )!
    );
  }

  const whereClause = and(...conditions);

  // Get total count
  const countResult = await db
    .select({ count: sql<number>`count(*)` })
    .from(students)
    .where(whereClause);
  const total = Number(countResult[0]?.count ?? 0);

  // Sorting
  const orderExpr =
    sortBy === 'admissionNo'
      ? sortOrder === 'desc'
        ? desc(students.admissionNo)
        : asc(students.admissionNo)
      : sortBy === 'rollNo'
        ? sortOrder === 'desc'
          ? desc(students.rollNo)
          : asc(students.rollNo)
        : sortOrder === 'desc'
          ? desc(students.firstName)
          : asc(students.firstName);

  const studentList = await db
    .select({
      id: students.id,
      admissionNo: students.admissionNo,
      rollNo: students.rollNo,
      firstName: students.firstName,
      middleName: students.middleName,
      lastName: students.lastName,
      dob: students.dob,
      gender: students.gender,
      bloodGroup: students.bloodGroup,
      category: students.category,
      photoUrl: students.photoUrl,
      classId: students.classId,
      sectionId: students.sectionId,
      academicYearId: students.academicYearId,
      houseId: students.houseId,
      status: students.status,
      createdAt: students.createdAt,
      className: classes.name,
      sectionName: sections.name,
      houseName: houses.name,
      houseColor: houses.color,
    })
    .from(students)
    .leftJoin(classes, eq(students.classId, classes.id))
    .leftJoin(sections, eq(students.sectionId, sections.id))
    .leftJoin(houses, eq(students.houseId, houses.id))
    .where(whereClause)
    .orderBy(orderExpr)
    .limit(limit)
    .offset(offset);

  return c.json({
    items: studentList,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  });
});

/**
 * GET /api/students/:id
 * Single student full master record
 */
studentsRouter.get('/:id', requirePermission('students', 'read'), async (c) => {
  const schoolId = c.get('schoolId');
  const studentId = c.req.param('id');
  const db = drizzle(c.env.DB);

  const found = await db
    .select({
      student: students,
      className: classes.name,
      sectionName: sections.name,
      houseName: houses.name,
      houseColor: houses.color,
    })
    .from(students)
    .leftJoin(classes, eq(students.classId, classes.id))
    .leftJoin(sections, eq(students.sectionId, sections.id))
    .leftJoin(houses, eq(students.houseId, houses.id))
    .where(and(eq(students.schoolId, schoolId), eq(students.id, studentId)))
    .limit(1);

  if (!found[0]) return c.json({ error: 'Student not found' }, 404);

  const raw = found[0].student;

  // Fetch linked guardians
  const guardianLinks = await db
    .select({
      link: studentGuardians,
      guardian: guardians,
    })
    .from(studentGuardians)
    .innerJoin(guardians, eq(studentGuardians.guardianId, guardians.id))
    .where(and(eq(studentGuardians.schoolId, schoolId), eq(studentGuardians.studentId, studentId)));

  // Fetch linked siblings
  const siblingLinks = await db
    .select({
      siblingId: studentSiblings.siblingStudentId,
      sibling: students,
      className: classes.name,
      sectionName: sections.name,
    })
    .from(studentSiblings)
    .innerJoin(students, eq(studentSiblings.siblingStudentId, students.id))
    .leftJoin(classes, eq(students.classId, classes.id))
    .leftJoin(sections, eq(students.sectionId, sections.id))
    .where(and(eq(studentSiblings.schoolId, schoolId), eq(studentSiblings.studentId, studentId)));

  // Fetch documents
  const docs = await db
    .select()
    .from(studentDocuments)
    .where(and(eq(studentDocuments.schoolId, schoolId), eq(studentDocuments.studentId, studentId)));

  return c.json({
    ...raw,
    className: found[0].className,
    sectionName: found[0].sectionName,
    houseName: found[0].houseName,
    houseColor: found[0].houseColor,
    address: JSON.parse(raw.addressJson),
    permanentAddress: raw.permanentAddressJson ? JSON.parse(raw.permanentAddressJson) : null,
    medical: raw.medicalJson ? JSON.parse(raw.medicalJson) : null,
    previousSchool: raw.previousSchoolJson ? JSON.parse(raw.previousSchoolJson) : null,
    guardians: guardianLinks.map((g) => ({
      ...g.guardian,
      address: g.guardian.addressJson ? JSON.parse(g.guardian.addressJson) : null,
      isPrimary: Boolean(g.link.isPrimary),
      isEmergencyContact: Boolean(g.link.isEmergencyContact),
    })),
    siblings: siblingLinks.map((s) => ({
      id: s.sibling.id,
      name: `${s.sibling.firstName} ${s.sibling.lastName}`,
      admissionNo: s.sibling.admissionNo,
      className: s.className,
      sectionName: s.sectionName,
    })),
    documents: docs,
  });
});

/**
 * POST /api/students
 */
studentsRouter.post('/', requirePermission('students', 'create'), async (c) => {
  const schoolId = c.get('schoolId');
  const body = await c.req.json();
  const parseResult = studentMasterSchema.safeParse(body);
  if (!parseResult.success) {
    return c.json({ error: 'Validation failed', details: parseResult.error.format() }, 400);
  }

  const d = parseResult.data;
  const db = drizzle(c.env.DB);
  const id = `stu_${Date.now()}_${generateRandomHex(4)}`;
  const now = new Date().toISOString();

  await db.insert(students).values({
    id,
    schoolId,
    admissionNo: d.admissionNo,
    rollNo: d.rollNo ?? null,
    firstName: d.firstName,
    middleName: d.middleName ?? null,
    lastName: d.lastName,
    dob: d.dob,
    gender: d.gender,
    bloodGroup: d.bloodGroup ?? null,
    category: d.category,
    aadhaarNumber: d.aadhaarNumber ?? null,
    nationality: d.nationality,
    religion: d.religion ?? null,
    classId: d.classId,
    sectionId: d.sectionId,
    academicYearId: d.academicYearId,
    houseId: d.houseId ?? null,
    photoUrl: d.photoUrl ?? null,
    addressJson: JSON.stringify(d.address),
    permanentAddressJson: d.permanentAddress ? JSON.stringify(d.permanentAddress) : null,
    medicalJson: d.medical ? JSON.stringify(d.medical) : null,
    previousSchoolJson: d.previousSchool ? JSON.stringify(d.previousSchool) : null,
    status: d.status,
    createdAt: now,
    updatedAt: now,
  });

  await logAuditEvent(c, {
    action: 'create_student',
    resource: 'students',
    resourceId: id,
    newValues: { admissionNo: d.admissionNo, name: `${d.firstName} ${d.lastName}` },
  });

  return c.json({ success: true, id }, 201);
});

/**
 * PUT /api/students/:id
 */
studentsRouter.put('/:id', requirePermission('students', 'update'), async (c) => {
  const schoolId = c.get('schoolId');
  const studentId = c.req.param('id');
  const body = await c.req.json();
  const parseResult = studentMasterSchema.safeParse(body);
  if (!parseResult.success) {
    return c.json({ error: 'Validation failed', details: parseResult.error.format() }, 400);
  }

  const d = parseResult.data;
  const db = drizzle(c.env.DB);
  const current = (await db.select().from(students).where(and(eq(students.schoolId, schoolId), eq(students.id, studentId))).limit(1))[0];
  if (!current) return c.json({ error: 'Student not found' }, 404);

  await db
    .update(students)
    .set({
      admissionNo: d.admissionNo,
      rollNo: d.rollNo ?? null,
      firstName: d.firstName,
      middleName: d.middleName ?? null,
      lastName: d.lastName,
      dob: d.dob,
      gender: d.gender,
      bloodGroup: d.bloodGroup ?? null,
      category: d.category,
      aadhaarNumber: d.aadhaarNumber ?? null,
      nationality: d.nationality,
      religion: d.religion ?? null,
      classId: d.classId,
      sectionId: d.sectionId,
      academicYearId: d.academicYearId,
      houseId: d.houseId ?? null,
      photoUrl: d.photoUrl ?? null,
      addressJson: JSON.stringify(d.address),
      permanentAddressJson: d.permanentAddress ? JSON.stringify(d.permanentAddress) : null,
      medicalJson: d.medical ? JSON.stringify(d.medical) : null,
      previousSchoolJson: d.previousSchool ? JSON.stringify(d.previousSchool) : null,
      status: d.status,
      updatedAt: new Date().toISOString(),
    })
    .where(and(eq(students.schoolId, schoolId), eq(students.id, studentId)));

  await logAuditEvent(c, {
    action: 'update_student',
    resource: 'students',
    resourceId: studentId,
    oldValues: { admissionNo: current.admissionNo, firstName: current.firstName, lastName: current.lastName },
    newValues: { admissionNo: d.admissionNo, firstName: d.firstName, lastName: d.lastName },
  });

  return c.json({ success: true, message: 'Student updated successfully' });
});

/**
 * DELETE /api/students/:id
 */
studentsRouter.delete('/:id', requirePermission('students', 'delete'), async (c) => {
  const schoolId = c.get('schoolId');
  const studentId = c.req.param('id');
  const db = drizzle(c.env.DB);

  const current = (await db.select().from(students).where(and(eq(students.schoolId, schoolId), eq(students.id, studentId))).limit(1))[0];
  if (!current) return c.json({ error: 'Student not found' }, 404);

  await db.delete(students).where(and(eq(students.schoolId, schoolId), eq(students.id, studentId)));

  await logAuditEvent(c, {
    action: 'delete_student',
    resource: 'students',
    resourceId: studentId,
    oldValues: { admissionNo: current.admissionNo, name: `${current.firstName} ${current.lastName}` },
  });

  return c.json({ success: true, message: 'Student deleted' });
});

/**
 * POST /api/students/:id/siblings
 * Link sibling student
 */
studentsRouter.post('/:id/siblings', requirePermission('students', 'update'), async (c) => {
  const schoolId = c.get('schoolId');
  const studentId = c.req.param('id');
  const body = await c.req.json();
  const parseResult = siblingLinkSchema.safeParse({ studentId, siblingStudentId: body.siblingStudentId });
  if (!parseResult.success) return c.json({ error: 'Invalid sibling payload' }, 400);

  const db = drizzle(c.env.DB);
  const siblingId = parseResult.data.siblingStudentId;

  // Add reciprocal link
  await db.insert(studentSiblings).values([
    {
      id: `sib_${Date.now()}_1`,
      schoolId,
      studentId,
      siblingStudentId: siblingId,
    },
    {
      id: `sib_${Date.now()}_2`,
      schoolId,
      studentId: siblingId,
      siblingStudentId: studentId,
    },
  ]);

  return c.json({ success: true, message: 'Sibling linked successfully' });
});

/**
 * POST /api/students/:id/guardians
 * Link guardian to student
 */
studentsRouter.post('/:id/guardians', requirePermission('students', 'update'), async (c) => {
  const schoolId = c.get('schoolId');
  const studentId = c.req.param('id');
  const body = await c.req.json();
  const parseResult = studentGuardianLinkSchema.safeParse({
    studentId,
    guardianId: body.guardianId,
    isPrimary: body.isPrimary,
    isEmergencyContact: body.isEmergencyContact,
  });
  if (!parseResult.success) return c.json({ error: 'Invalid guardian link payload' }, 400);

  const db = drizzle(c.env.DB);
  const id = `sg_${Date.now()}_${generateRandomHex(3)}`;

  await db.insert(studentGuardians).values({
    id,
    schoolId,
    studentId,
    guardianId: parseResult.data.guardianId,
    isPrimary: parseResult.data.isPrimary,
    isEmergencyContact: parseResult.data.isEmergencyContact,
  });

  return c.json({ success: true, id }, 201);
});

/**
 * POST /api/students/:id/documents
 * Record document metadata in D1
 */
studentsRouter.post('/:id/documents', requirePermission('students', 'update'), async (c) => {
  const schoolId = c.get('schoolId');
  const studentId = c.req.param('id');
  const body = await c.req.json();

  const db = drizzle(c.env.DB);
  const id = `doc_${Date.now()}_${generateRandomHex(3)}`;

  await db.insert(studentDocuments).values({
    id,
    schoolId,
    studentId,
    documentType: body.documentType ?? 'General',
    fileKey: body.fileKey,
    fileName: body.fileName,
    fileSize: body.fileSize ?? 0,
    mimeType: body.mimeType ?? 'application/pdf',
    uploadedAt: new Date().toISOString(),
  });

  return c.json({ success: true, id }, 201);
});