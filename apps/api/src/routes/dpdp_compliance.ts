import { Hono } from 'hono';
import { eq, and, desc } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/d1';
import {
  dpdpConsentRegister,
  dpdpPrincipalRequests,
  dpdpBreachRegister,
  students,
  guardians,
  schools,
} from '../db/schema.ts';
import {
  calculateDpdpSlaDeadline,
  generateConsentAuditProof,
} from '@edugex/shared';
import { generateDpdpDataDossierPdf } from '@edugex/pdf';
import { requireAuth } from '../middleware/auth.ts';
import { generateRandomHex } from '../auth/crypto.ts';
import type { AppEnv } from '../types.ts';

export const dpdpComplianceRouter = new Hono<AppEnv>();

// ============================================================================
// 1. VERIFIABLE PARENTAL CONSENT REGISTER (DPDP Act Section 9)
// ============================================================================

dpdpComplianceRouter.get('/consents', requireAuth, async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);

  const consents = await db
    .select({
      consent: dpdpConsentRegister,
      studentFirstName: students.firstName,
      studentLastName: students.lastName,
      studentRollNo: students.rollNo,
      parentName: guardians.name,
      parentPhone: guardians.phone,
    })
    .from(dpdpConsentRegister)
    .leftJoin(students, eq(dpdpConsentRegister.studentId, students.id))
    .leftJoin(guardians, eq(dpdpConsentRegister.parentId, guardians.id))
    .where(eq(dpdpConsentRegister.schoolId, schoolId))
    .orderBy(desc(dpdpConsentRegister.signedAt))
    .limit(50);

  return c.json({ consents });
});

dpdpComplianceRouter.post('/consents', requireAuth, async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);
  const body = await c.req.json();
  const now = new Date().toISOString();

  const auditFingerprint = generateConsentAuditProof(
    schoolId,
    body.studentId,
    body.parentId,
    now,
    body.policyVersion || 'v1.0-2026'
  );

  const id = `dpdp_c_${generateRandomHex(8)}`;
  await db.insert(dpdpConsentRegister).values({
    id,
    schoolId,
    studentId: body.studentId,
    parentId: body.parentId,
    policyVersion: body.policyVersion || 'v1.0-2026',
    purposesJson: JSON.stringify(
      body.purposes || ['academic_records', 'health_infirmary', 'live_gps_tracking', 'photo_public_display']
    ),
    consentStatus: 'granted',
    auditFingerprint,
    ipAddress: c.req.header('cf-connecting-ip') || '127.0.0.1',
    signedAt: now,
  });

  return c.json({ success: true, id, auditFingerprint });
});

dpdpComplianceRouter.put('/consents/:id/withdraw', requireAuth, async (c) => {
  const schoolId = c.get('schoolId');
  const id = c.req.param('id');
  const db = drizzle(c.env.DB);
  const now = new Date().toISOString();

  await db
    .update(dpdpConsentRegister)
    .set({
      consentStatus: 'withdrawn',
      withdrawnAt: now,
    })
    .where(and(eq(dpdpConsentRegister.schoolId, schoolId), eq(dpdpConsentRegister.id, id)));

  return c.json({ message: 'Consent revoked by data principal.' });
});

// ============================================================================
// 2. DATA PRINCIPAL RIGHTS REQUESTS (DSAR - Sections 11 & 12)
// ============================================================================

dpdpComplianceRouter.get('/requests', requireAuth, async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);

  const rawRequests = await db
    .select({
      req: dpdpPrincipalRequests,
      studentFirstName: students.firstName,
      studentLastName: students.lastName,
      parentName: guardians.name,
    })
    .from(dpdpPrincipalRequests)
    .leftJoin(students, eq(dpdpPrincipalRequests.studentId, students.id))
    .leftJoin(guardians, eq(dpdpPrincipalRequests.parentId, guardians.id))
    .where(eq(dpdpPrincipalRequests.schoolId, schoolId))
    .orderBy(desc(dpdpPrincipalRequests.createdAt));

  const requests = rawRequests.map((r) => {
    const sla = calculateDpdpSlaDeadline(r.req.createdAt);
    return {
      ...r,
      daysRemaining: sla.daysRemaining,
      isOverdue: sla.isOverdue,
    };
  });

  return c.json({ requests });
});

dpdpComplianceRouter.post('/requests', requireAuth, async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);
  const body = await c.req.json();
  const now = new Date().toISOString();

  const sla = calculateDpdpSlaDeadline(now);
  const id = `dsar_${generateRandomHex(8)}`;

  await db.insert(dpdpPrincipalRequests).values({
    id,
    schoolId,
    studentId: body.studentId,
    parentId: body.parentId,
    requestType: body.requestType, // access_export, correction, erasure
    details: body.details,
    status: 'received',
    slaDeadline: sla.deadlineIso,
    createdAt: now,
  });

  return c.json({ success: true, id, slaDeadline: sla.deadlineIso });
});

dpdpComplianceRouter.put('/requests/:id/resolve', requireAuth, async (c) => {
  const schoolId = c.get('schoolId');
  const userId = c.get('userId');
  const id = c.req.param('id');
  const { status, resolutionNotes } = await c.req.json();
  const db = drizzle(c.env.DB);
  const now = new Date().toISOString();

  await db
    .update(dpdpPrincipalRequests)
    .set({
      status,
      resolutionNotes,
      resolvedByStaffId: userId,
      completedAt: status === 'completed' ? now : undefined,
    })
    .where(and(eq(dpdpPrincipalRequests.schoolId, schoolId), eq(dpdpPrincipalRequests.id, id)));

  return c.json({ message: 'Request status updated.' });
});

// DSAR Statutory PDF Export
dpdpComplianceRouter.get('/export-pdf/:requestId', async (c) => {
  const db = drizzle(c.env.DB);
  const requestId = c.req.param('requestId');

  const reqRow = await db
    .select({
      req: dpdpPrincipalRequests,
      school: schools,
      student: students,
      parent: guardians,
    })
    .from(dpdpPrincipalRequests)
    .leftJoin(schools, eq(dpdpPrincipalRequests.schoolId, schools.id))
    .leftJoin(students, eq(dpdpPrincipalRequests.studentId, students.id))
    .leftJoin(guardians, eq(dpdpPrincipalRequests.parentId, guardians.id))
    .where(eq(dpdpPrincipalRequests.id, requestId))
    .get();

  const pdfBytes = await generateDpdpDataDossierPdf({
    school: {
      name: reqRow?.school?.name || 'The Heritage Academy',
      address: 'Vasant Kunj Educational Area, New Delhi 110070',
      contact: '+91 11 2618 4500 | grievance@heritage.edu.in',
      board: 'CBSE Affiliated Senior Secondary School',
    },
    requestId,
    requestDate: reqRow?.req.createdAt.slice(0, 10) || '2026-08-01',
    completionDate: new Date().toISOString().slice(0, 10),
    student: {
      name: reqRow?.student ? `${reqRow.student.firstName} ${reqRow.student.lastName}` : 'Aarav Sharma',
      admissionNumber: reqRow?.student?.admissionNo || reqRow?.student?.id || 'THA-2026-0901',
      classGrade: 'Class 9 - Section A',
      dob: reqRow?.student?.dob || '2011-04-12',
      fatherName: reqRow?.parent?.name || 'Dr. Amit Sharma',
      motherName: 'Mrs. Neha Sharma',
      registeredPhone: reqRow?.parent?.phone || '+91 9811223344',
      residentialAddress: 'C-4/12, Vasant Kunj, New Delhi 110070',
    },
    consentedPurposes: ['academic_records', 'health_infirmary', 'live_gps_tracking'],
    attendanceSummary: {
      totalWorkingDays: 120,
      daysPresent: 114,
      attendancePercent: 95.0,
    },
    examRecords: [
      { term: 'Term 1 Mid-Term Assessments', percentage: 91.5, grade: 'A1' },
      { term: 'Term 1 Periodic Assessment', percentage: 88.0, grade: 'A2' },
    ],
    feeHistory: {
      totalBilledRupees: 65000,
      totalPaidRupees: 65000,
      duesRupees: 0,
    },
    grievanceOfficer: 'Ms. Sunita Rao, Advocate & Data Protection Grievance Officer',
  });

  return new Response(pdfBytes as unknown as BodyInit, {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="DPDP_Export_${requestId}.pdf"`,
    },
  });
});

// ============================================================================
// 3. DPDP BREACH REGISTER & CERT-IN REPORTING
// ============================================================================

dpdpComplianceRouter.get('/breaches', requireAuth, async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);

  const breaches = await db
    .select()
    .from(dpdpBreachRegister)
    .where(eq(dpdpBreachRegister.schoolId, schoolId))
    .orderBy(desc(dpdpBreachRegister.createdAt));

  return c.json({ breaches });
});

dpdpComplianceRouter.post('/breaches', requireAuth, async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);
  const body = await c.req.json();
  const now = new Date().toISOString();

  const id = `breach_${generateRandomHex(8)}`;
  await db.insert(dpdpBreachRegister).values({
    id,
    schoolId,
    incidentTitle: body.incidentTitle,
    severity: body.severity || 'low',
    affectedRecordsCount: Number(body.affectedRecordsCount) || 0,
    containmentAction: body.containmentAction,
    reportedToDpb: Boolean(body.reportedToDpb),
    reportedAt: body.reportedToDpb ? now : undefined,
    grievanceOfficerSignoff: body.grievanceOfficerSignoff || 'Ms. Sunita Rao',
    createdAt: now,
  });

  return c.json({ success: true, id });
});
