import { Hono } from 'hono';
import { eq, and, inArray } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/d1';
import {
  validateStudentCsv,
  type StudentImportRow,
} from '@edugex/shared';
import {
  students,
  guardians,
  studentGuardians,
  staff,
  classes,
  sections,
  academicYears,
} from '../db/schema.ts';
import { requireAuth, requirePermission } from '../middleware/auth.ts';
import { logAuditEvent } from '../middleware/audit.ts';
import { generateRandomHex } from '../auth/crypto.ts';

import type { AppEnv } from '../types.ts';

export const importExportRouter = new Hono<AppEnv>();

importExportRouter.use('*', requireAuth());

/**
 * POST /api/import-export/students/validate
 * Validates student CSV, detects duplicates, returns preview
 */
importExportRouter.post('/students/validate', requirePermission('students', 'import'), async (c) => {
  const schoolId = c.get('schoolId');
  const body = await c.req.json();
  const csvContent = body.csvContent;
  if (!csvContent || typeof csvContent !== 'string') {
    return c.json({ error: 'csvContent string is required' }, 400);
  }

  const result = validateStudentCsv(csvContent);
  const db = drizzle(c.env.DB);

  // Check duplicate admission numbers in existing DB
  const admissionNos = result.validRows.map((r) => r.admissionNo);
  const existingRecords =
    admissionNos.length > 0
      ? await db
          .select({ admissionNo: students.admissionNo })
          .from(students)
          .where(and(eq(students.schoolId, schoolId), inArray(students.admissionNo, admissionNos)))
      : [];

  const existingSet = new Set(existingRecords.map((r) => r.admissionNo));
  const finalValidRows: StudentImportRow[] = [];

  result.validRows.forEach((row, idx) => {
    if (existingSet.has(row.admissionNo)) {
      result.errorRows.push({
        rowNumber: idx + 2,
        data: row as unknown as Record<string, string>,
        errors: [{ field: 'admissionNo', message: `Admission No '${row.admissionNo}' already exists in school database` }],
      });
    } else {
      finalValidRows.push(row);
    }
  });

  return c.json({
    totalRows: result.totalRows,
    validCount: finalValidRows.length,
    errorCount: result.errorRows.length,
    previewRows: finalValidRows.slice(0, 10),
    errorRows: result.errorRows,
  });
});

/**
 * POST /api/import-export/students/commit
 * Commits verified rows to D1
 */
importExportRouter.post('/students/commit', requirePermission('students', 'import'), async (c) => {
  const schoolId = c.get('schoolId');
  const body = await c.req.json();
  const rows: StudentImportRow[] = body.rows;
  if (!Array.isArray(rows) || rows.length === 0) {
    return c.json({ error: 'No rows provided to commit' }, 400);
  }

  const db = drizzle(c.env.DB);

  // Fetch classes and current academic year
  const schoolClasses = await db.select().from(classes).where(eq(classes.schoolId, schoolId));
  const schoolSections = await db.select().from(sections).where(eq(sections.schoolId, schoolId));
  const currentYear = (
    await db.select().from(academicYears).where(and(eq(academicYears.schoolId, schoolId), eq(academicYears.isCurrent, true))).limit(1)
  )[0];

  const classMap = new Map(schoolClasses.map((cl) => [cl.name.toLowerCase().trim(), cl.id]));
  const defaultClassId = schoolClasses[0]?.id ?? 'cls_default';
  const defaultYearId = currentYear?.id ?? 'ay_default';

  let insertedCount = 0;
  const now = new Date().toISOString();

  for (const row of rows) {
    const studentId = `stu_${Date.now()}_${generateRandomHex(3)}`;
    const classId = classMap.get(row.className.toLowerCase().trim()) ?? defaultClassId;
    const section = schoolSections.find((s) => s.classId === classId && s.name.toLowerCase() === row.sectionName.toLowerCase()) ?? schoolSections[0];

    // Insert student
    await db.insert(students).values({
      id: studentId,
      schoolId,
      admissionNo: row.admissionNo,
      rollNo: row.rollNo ?? null,
      firstName: row.firstName,
      lastName: row.lastName,
      dob: row.dob,
      gender: row.gender,
      bloodGroup: row.bloodGroup ?? null,
      classId,
      sectionId: section?.id ?? 'sec_default',
      academicYearId: defaultYearId,
      addressJson: JSON.stringify({
        line1: row.addressLine,
        city: row.city,
        state: 'Delhi',
        pincode: row.pincode,
        country: 'India',
      }),
      status: 'active',
      createdAt: now,
      updatedAt: now,
    });

    // Insert father/guardian
    const guardianId = `grd_${Date.now()}_${generateRandomHex(3)}`;
    await db.insert(guardians).values({
      id: guardianId,
      schoolId,
      name: row.fatherName,
      relation: 'father',
      phone: row.guardianPhone,
      email: row.guardianEmail ?? null,
      createdAt: now,
    });

    // Link guardian
    await db.insert(studentGuardians).values({
      id: `sg_${Date.now()}_${generateRandomHex(3)}`,
      schoolId,
      studentId,
      guardianId,
      isPrimary: true,
      isEmergencyContact: true,
    });

    insertedCount++;
  }

  await logAuditEvent(c, {
    action: 'bulk_import_students',
    resource: 'students',
    newValues: { count: insertedCount },
  });

  return c.json({ success: true, insertedCount });
});

/**
 * GET /api/import-export/students/export
 * Full CSV export of active students
 */
importExportRouter.get('/students/export', requirePermission('students', 'export'), async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);

  const studentList = await db
    .select({
      admissionNo: students.admissionNo,
      rollNo: students.rollNo,
      firstName: students.firstName,
      lastName: students.lastName,
      dob: students.dob,
      gender: students.gender,
      bloodGroup: students.bloodGroup,
      category: students.category,
      className: classes.name,
      sectionName: sections.name,
      status: students.status,
      addressJson: students.addressJson,
    })
    .from(students)
    .leftJoin(classes, eq(students.classId, classes.id))
    .leftJoin(sections, eq(students.sectionId, sections.id))
    .where(eq(students.schoolId, schoolId));

  const headers = [
    'Admission No',
    'Roll No',
    'First Name',
    'Last Name',
    'DOB',
    'Gender',
    'Blood Group',
    'Category',
    'Class',
    'Section',
    'Status',
    'City',
    'Pincode',
  ];

  const csvRows = [headers.join(',')];

  studentList.forEach((s) => {
    let city = '';
    let pin = '';
    try {
      const addr = JSON.parse(s.addressJson);
      city = addr.city || '';
      pin = addr.pincode || '';
    } catch {
      // Address JSON was empty or malformed
    }

    const row = [
      `"${s.admissionNo}"`,
      `"${s.rollNo ?? ''}"`,
      `"${s.firstName}"`,
      `"${s.lastName}"`,
      `"${s.dob}"`,
      `"${s.gender}"`,
      `"${s.bloodGroup ?? ''}"`,
      `"${s.category}"`,
      `"${s.className ?? ''}"`,
      `"${s.sectionName ?? ''}"`,
      `"${s.status}"`,
      `"${city}"`,
      `"${pin}"`,
    ];
    csvRows.push(row.join(','));
  });

  await logAuditEvent(c, {
    action: 'bulk_export_students',
    resource: 'students',
    newValues: { count: studentList.length },
  });

  return new Response(csvRows.join('\n'), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': 'attachment; filename="students_export.csv"',
    },
  });
});

/**
 * GET /api/import-export/staff/export
 */
importExportRouter.get('/staff/export', requirePermission('staff', 'export'), async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);

  const staffList = await db.select().from(staff).where(eq(staff.schoolId, schoolId));

  const headers = ['Emp Code', 'First Name', 'Last Name', 'Email', 'Phone', 'Designation', 'Department', 'Is Teaching', 'Joining Date', 'Status'];
  const csvRows = [headers.join(',')];

  staffList.forEach((s) => {
    const row = [
      `"${s.empCode}"`,
      `"${s.firstName}"`,
      `"${s.lastName}"`,
      `"${s.email}"`,
      `"${s.phone}"`,
      `"${s.designation}"`,
      `"${s.department}"`,
      `"${s.isTeaching ? 'true' : 'false'}"`,
      `"${s.joiningDate}"`,
      `"${s.status}"`,
    ];
    csvRows.push(row.join(','));
  });

  return new Response(csvRows.join('\n'), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': 'attachment; filename="staff_export.csv"',
    },
  });
});