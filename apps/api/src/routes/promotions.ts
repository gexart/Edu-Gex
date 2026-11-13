import { Hono } from 'hono';
import { eq, and, desc } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/d1';
import {
  classTransferSchema,
  bulkPromotionSchema,
  tcCertificateSchema,
  bonafideCertificateSchema,
} from '@edugex/shared';
import {
  students,
  certificates,
  schools,
} from '../db/schema.ts';
import { requireAuth, requirePermission } from '../middleware/auth.ts';
import { logAuditEvent } from '../middleware/audit.ts';
import { generateRandomHex } from '../auth/crypto.ts';

import type { AppEnv } from '../types.ts';

export const promotionsRouter = new Hono<AppEnv>();

promotionsRouter.use('*', requireAuth());

/**
 * POST /api/promotions/transfer
 * Transfer a student to another class or section
 */
promotionsRouter.post('/transfer', requirePermission('promotions', 'create'), async (c) => {
  const schoolId = c.get('schoolId');
  const body = await c.req.json();
  const parseResult = classTransferSchema.safeParse(body);
  if (!parseResult.success) return c.json({ error: 'Validation failed' }, 400);

  const { studentId, targetClassId, targetSectionId, reason } = parseResult.data;
  const db = drizzle(c.env.DB);

  const current = (await db.select().from(students).where(and(eq(students.schoolId, schoolId), eq(students.id, studentId))).limit(1))[0];
  if (!current) return c.json({ error: 'Student not found' }, 404);

  await db
    .update(students)
    .set({
      classId: targetClassId,
      sectionId: targetSectionId,
      updatedAt: new Date().toISOString(),
    })
    .where(and(eq(students.schoolId, schoolId), eq(students.id, studentId)));

  await logAuditEvent(c, {
    action: 'class_transfer',
    resource: 'students',
    resourceId: studentId,
    oldValues: { classId: current.classId, sectionId: current.sectionId },
    newValues: { classId: targetClassId, sectionId: targetSectionId, reason },
  });

  return c.json({ success: true, message: 'Student transferred successfully' });
});

/**
 * POST /api/promotions/bulk-promote
 * End-of-year promotion tool
 */
promotionsRouter.post('/bulk-promote', requirePermission('promotions', 'create'), async (c) => {
  const schoolId = c.get('schoolId');
  const body = await c.req.json();
  const parseResult = bulkPromotionSchema.safeParse(body);
  if (!parseResult.success) return c.json({ error: 'Validation failed', details: parseResult.error.format() }, 400);

  const { targetAcademicYearId, targetClassId, defaultTargetSectionId, promotions } = parseResult.data;
  const db = drizzle(c.env.DB);
  let promotedCount = 0;
  let detainedCount = 0;
  let leftCount = 0;

  for (const item of promotions) {
    if (item.action === 'promote') {
      const section = item.targetSectionId ?? defaultTargetSectionId;
      if (!section) continue;
      await db
        .update(students)
        .set({
          academicYearId: targetAcademicYearId,
          classId: targetClassId,
          sectionId: section,
          updatedAt: new Date().toISOString(),
        })
        .where(and(eq(students.schoolId, schoolId), eq(students.id, item.studentId)));
      promotedCount++;
    } else if (item.action === 'detain') {
      await db
        .update(students)
        .set({
          academicYearId: targetAcademicYearId,
          updatedAt: new Date().toISOString(),
        })
        .where(and(eq(students.schoolId, schoolId), eq(students.id, item.studentId)));
      detainedCount++;
    } else if (item.action === 'left_school') {
      await db
        .update(students)
        .set({
          status: 'transferred',
          updatedAt: new Date().toISOString(),
        })
        .where(and(eq(students.schoolId, schoolId), eq(students.id, item.studentId)));
      leftCount++;
    }
  }

  await logAuditEvent(c, {
    action: 'bulk_promotion',
    resource: 'students',
    newValues: { targetAcademicYearId, targetClassId, promotedCount, detainedCount, leftCount },
  });

  return c.json({
    success: true,
    summary: { promotedCount, detainedCount, leftCount },
  });
});

/**
 * POST /api/promotions/certificates/tc
 * Generate Transfer Certificate
 */
promotionsRouter.post('/certificates/tc', requirePermission('certificates', 'create'), async (c) => {
  const schoolId = c.get('schoolId');
  const session = c.get('session');
  const body = await c.req.json();
  const parseResult = tcCertificateSchema.safeParse(body);
  if (!parseResult.success) return c.json({ error: 'Validation failed' }, 400);

  const d = parseResult.data;
  const db = drizzle(c.env.DB);

  // Fetch student info
  const student = (await db.select().from(students).where(and(eq(students.schoolId, schoolId), eq(students.id, d.studentId))).limit(1))[0];
  if (!student) return c.json({ error: 'Student not found' }, 404);

  const id = `tc_${Date.now()}_${generateRandomHex(3)}`;
  await db.insert(certificates).values({
    id,
    schoolId,
    studentId: d.studentId,
    type: 'TRANSFER_CERTIFICATE',
    certificateNo: d.tcNumber,
    issueDate: d.issueDate,
    dataJson: JSON.stringify({
      ...d,
      studentName: `${student.firstName} ${student.lastName}`,
      admissionNo: student.admissionNo,
      dob: student.dob,
    }),
    issuedBy: session.name,
    createdAt: new Date().toISOString(),
  });

  // Mark student as transferred
  await db.update(students).set({ status: 'transferred' }).where(eq(students.id, student.id));

  await logAuditEvent(c, {
    action: 'issue_tc',
    resource: 'certificates',
    resourceId: id,
    newValues: { studentAdmissionNo: student.admissionNo, tcNumber: d.tcNumber },
  });

  return c.json({ success: true, id, certificateNo: d.tcNumber }, 201);
});

/**
 * POST /api/promotions/certificates/bonafide
 * Generate Bonafide Certificate
 */
promotionsRouter.post('/certificates/bonafide', requirePermission('certificates', 'create'), async (c) => {
  const schoolId = c.get('schoolId');
  const session = c.get('session');
  const body = await c.req.json();
  const parseResult = bonafideCertificateSchema.safeParse(body);
  if (!parseResult.success) return c.json({ error: 'Validation failed' }, 400);

  const d = parseResult.data;
  const db = drizzle(c.env.DB);

  const student = (await db.select().from(students).where(and(eq(students.schoolId, schoolId), eq(students.id, d.studentId))).limit(1))[0];
  if (!student) return c.json({ error: 'Student not found' }, 404);

  const id = `bon_${Date.now()}_${generateRandomHex(3)}`;
  await db.insert(certificates).values({
    id,
    schoolId,
    studentId: d.studentId,
    type: 'BONAFIDE',
    certificateNo: d.certificateNumber,
    issueDate: d.issueDate,
    dataJson: JSON.stringify({
      ...d,
      studentName: `${student.firstName} ${student.lastName}`,
      admissionNo: student.admissionNo,
      dob: student.dob,
    }),
    issuedBy: session.name,
    createdAt: new Date().toISOString(),
  });

  await logAuditEvent(c, {
    action: 'issue_bonafide',
    resource: 'certificates',
    resourceId: id,
    newValues: { studentAdmissionNo: student.admissionNo, certificateNo: d.certificateNumber },
  });

  return c.json({ success: true, id, certificateNo: d.certificateNumber }, 201);
});

/**
 * GET /api/promotions/certificates
 */
promotionsRouter.get('/certificates', requirePermission('certificates', 'read'), async (c) => {
  const schoolId = c.get('schoolId');
  const type = c.req.query('type');
  const studentId = c.req.query('studentId');
  const db = drizzle(c.env.DB);

  const conditions = [eq(certificates.schoolId, schoolId)];
  if (type) conditions.push(eq(certificates.type, type));
  if (studentId) conditions.push(eq(certificates.studentId, studentId));

  const items = await db
    .select({
      cert: certificates,
      studentName: students.firstName,
      studentLastName: students.lastName,
      admissionNo: students.admissionNo,
    })
    .from(certificates)
    .innerJoin(students, eq(certificates.studentId, students.id))
    .where(and(...conditions))
    .orderBy(desc(certificates.createdAt));

  return c.json(
    items.map((i) => ({
      ...i.cert,
      studentName: `${i.studentName} ${i.studentLastName}`,
      admissionNo: i.admissionNo,
      data: JSON.parse(i.cert.dataJson),
    }))
  );
});

/**
 * GET /api/promotions/certificates/:id/render
 * Generates an institutional print-ready HTML page with school letterhead
 */
promotionsRouter.get('/certificates/:id/render', requirePermission('certificates', 'read'), async (c) => {
  const schoolId = c.get('schoolId');
  const id = c.req.param('id');
  const db = drizzle(c.env.DB);

  const cert = (await db.select().from(certificates).where(and(eq(certificates.schoolId, schoolId), eq(certificates.id, id))).limit(1))[0];
  if (!cert) return c.text('Certificate not found', 404);

  const school = (await db.select().from(schools).where(eq(schools.id, schoolId)).limit(1))[0];
  const letterhead = school ? JSON.parse(school.letterheadJson) : {};
  const data = JSON.parse(cert.dataJson);

  const isTc = cert.type === 'TRANSFER_CERTIFICATE';
  const title = isTc ? 'TRANSFER CERTIFICATE' : 'BONAFIDE CERTIFICATE';

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>${title} - ${cert.certificateNo}</title>
  <style>
    @page { size: A4 portrait; margin: 20mm; }
    body {
      font-family: 'Newsreader', 'Times New Roman', serif;
      color: #14213D;
      background: #FFFFFF;
      margin: 0;
      padding: 40px;
      line-height: 1.6;
    }
    .letterhead {
      text-align: center;
      border-bottom: 2px solid #14213D;
      padding-bottom: 16px;
      margin-bottom: 24px;
    }
    .school-title {
      font-size: 24pt;
      font-weight: bold;
      letter-spacing: 1px;
      margin: 0;
    }
    .school-subtitle {
      font-size: 11pt;
      color: #5B6475;
      margin: 4px 0;
    }
    .school-contact {
      font-size: 9.5pt;
      color: #5B6475;
    }
    .cert-title-container {
      text-align: center;
      margin: 24px 0;
    }
    .cert-title {
      font-size: 16pt;
      font-weight: bold;
      letter-spacing: 2px;
      text-transform: uppercase;
      border: 1px solid #14213D;
      display: inline-block;
      padding: 6px 24px;
    }
    .meta-row {
      display: flex;
      justify-content: space-between;
      font-family: 'IBM Plex Mono', monospace;
      font-size: 10pt;
      margin-bottom: 20px;
    }
    .cert-body {
      font-size: 12pt;
      text-align: justify;
      line-height: 2;
      margin: 30px 0;
    }
    .field-label {
      font-weight: bold;
    }
    .table-details {
      width: 100%;
      border-collapse: collapse;
      margin: 20px 0;
    }
    .table-details td {
      padding: 8px 12px;
      border-bottom: 1px solid #E3DED3;
      font-size: 11pt;
    }
    .table-details td:first-child {
      font-weight: bold;
      width: 40%;
      color: #5B6475;
    }
    .footer-signatures {
      display: flex;
      justify-content: space-between;
      margin-top: 60px;
      padding-top: 20px;
    }
    .sig-block {
      text-align: center;
      width: 200px;
    }
    .sig-line {
      border-top: 1px solid #14213D;
      margin-bottom: 6px;
    }
    @media print {
      body { padding: 0; }
      .no-print { display: none; }
    }
  </style>
</head>
<body>
  <div class="no-print" style="margin-bottom: 20px; text-align: right;">
    <button onclick="window.print()" style="padding: 8px 16px; background: #14213D; color: #fff; border: none; cursor: pointer; border-radius: 4px; font-weight: bold;">
      Print Certificate
    </button>
  </div>

  <div class="letterhead">
    <h1 class="school-title">${letterhead.headerTitle || school?.name}</h1>
    <div class="school-subtitle">${letterhead.headerSubtitle || 'Recognized & Affiliated Institution'}</div>
    <div class="school-contact">${letterhead.addressLine1}, ${letterhead.addressLine2} | ${letterhead.contactInfo}</div>
  </div>

  <div class="cert-title-container">
    <div class="cert-title">${title}</div>
  </div>

  <div class="meta-row">
    <div><strong>Certificate No:</strong> ${cert.certificateNo}</div>
    <div><strong>Date of Issue:</strong> ${cert.issueDate}</div>
  </div>

  ${
    isTc
      ? `
    <table class="table-details">
      <tr><td>1. Name of Pupil</td><td><strong>${data.studentName}</strong></td></tr>
      <tr><td>2. Admission No.</td><td>${data.admissionNo}</td></tr>
      <tr><td>3. Date of Birth</td><td>${data.dob}</td></tr>
      <tr><td>4. Date of Leaving School</td><td>${data.leavingDate}</td></tr>
      <tr><td>5. Reason for Leaving</td><td>${data.reasonForLeaving}</td></tr>
      <tr><td>6. General Conduct</td><td>${data.conduct}</td></tr>
      <tr><td>7. Academic Progress</td><td>${data.academicProgress}</td></tr>
      <tr><td>8. School Dues Cleared</td><td>${data.duesCleared ? 'Yes (Full clearance verified)' : 'Pending'}</td></tr>
      <tr><td>9. Remarks</td><td>${data.remarks || 'None'}</td></tr>
    </table>
  `
      : `
    <div class="cert-body">
      This is to certify that <strong>${data.studentName}</strong>, bearing Admission Number <strong>${data.admissionNo}</strong>, 
      is a bonafide student of this institution. According to school records, the student's date of birth is 
      <strong>${data.dob}</strong>.
      <br><br>
      This certificate is being issued upon parent request for the purpose of: <strong>${data.purpose}</strong>.
      <br><br>
      We wish the student all success in their future academic endeavors.
    </div>
  `
  }

  <div class="footer-signatures">
    <div class="sig-block">
      <div class="sig-line"></div>
      <div>Prepared By</div>
      <small style="color: #5B6475;">${cert.issuedBy}</small>
    </div>
    <div class="sig-block">
      <div class="sig-line"></div>
      <div>Verified By</div>
      <small style="color: #5B6475;">Office In-Charge</small>
    </div>
    <div class="sig-block">
      <div class="sig-line"></div>
      <div>${letterhead.signatoryTitle || 'Principal'}</div>
      <small style="color: #5B6475;">Official Seal</small>
    </div>
  </div>
</body>
</html>`;

  return c.html(html);
});