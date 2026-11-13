import { Hono } from 'hono';
import { eq, and, desc } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/d1';
import { generateStaffOfferLetterPdf, type StaffOfferLetterData } from '@edugex/pdf';
import {
  schools,
  staff,
  staffVacancies,
  staffApplicants,
  staffComplianceChecks,
  staffDutyRosters,
  biometricAttendanceLogs,
  attendanceRegularisations,
  facilityMaintenanceTickets,
} from '../db/schema.ts';
import { requireAuth } from '../middleware/auth.ts';
import { generateRandomHex } from '../auth/crypto.ts';
import type { AppEnv } from '../types.ts';

export const hrLifecycleRouter = new Hono<AppEnv>();

hrLifecycleRouter.use('*', requireAuth());

/**
 * GET /api/hr/vacancies
 */
hrLifecycleRouter.get('/vacancies', async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);

  const items = await db
    .select()
    .from(staffVacancies)
    .where(eq(staffVacancies.schoolId, schoolId))
    .orderBy(desc(staffVacancies.createdAt))
    .all();

  return c.json({ items });
});

/**
 * POST /api/hr/vacancies
 */
hrLifecycleRouter.post('/vacancies', async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);

  const body = await c.req.json<{
    jobTitle: string;
    department: string;
    openingsCount?: number;
    experienceRequiredYears?: number;
    qualificationRequired: string;
    jobDescription: string;
  }>();

  const newId = `vac_${generateRandomHex(8)}`;
  const now = new Date().toISOString();

  await db.insert(staffVacancies).values({
    id: newId,
    schoolId,
    jobTitle: body.jobTitle,
    department: body.department,
    openingsCount: body.openingsCount || 1,
    experienceRequiredYears: body.experienceRequiredYears || 0,
    qualificationRequired: body.qualificationRequired,
    jobDescription: body.jobDescription,
    status: 'open',
    createdAt: now,
  });

  return c.json({ success: true, id: newId }, 201);
});

/**
 * GET /api/hr/applicants
 */
hrLifecycleRouter.get('/applicants', async (c) => {
  const schoolId = c.get('schoolId');
  const vacancyId = c.req.query('vacancyId');
  const stage = c.req.query('stage');
  const db = drizzle(c.env.DB);

  let query = db.select().from(staffApplicants).where(eq(staffApplicants.schoolId, schoolId)).$dynamic();
  if (vacancyId) query = query.where(eq(staffApplicants.vacancyId, vacancyId));
  if (stage) query = query.where(eq(staffApplicants.currentStage, stage));

  const items = await query.orderBy(desc(staffApplicants.createdAt)).all();
  return c.json({ items });
});

/**
 * POST /api/hr/applicants
 */
hrLifecycleRouter.post('/applicants', async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);

  const body = await c.req.json<{
    vacancyId: string;
    applicantName: string;
    email: string;
    phone: string;
    resumeUrl?: string;
    yearsExperience?: number;
    notes?: string;
  }>();

  const newId = `app_${generateRandomHex(8)}`;
  const now = new Date().toISOString();

  await db.insert(staffApplicants).values({
    id: newId,
    schoolId,
    vacancyId: body.vacancyId,
    applicantName: body.applicantName,
    email: body.email,
    phone: body.phone,
    resumeUrl: body.resumeUrl || null,
    yearsExperience: body.yearsExperience || 0,
    currentStage: 'applied',
    notes: body.notes || null,
    createdAt: now,
  });

  return c.json({ success: true, id: newId }, 201);
});

/**
 * POST /api/hr/applicants/:id/offer-letter
 */
hrLifecycleRouter.post('/applicants/:id/offer-letter', async (c) => {
  const schoolId = c.get('schoolId');
  const applicantId = c.req.param('id');
  const db = drizzle(c.env.DB);

  const applicant = await db
    .select()
    .from(staffApplicants)
    .where(and(eq(staffApplicants.id, applicantId), eq(staffApplicants.schoolId, schoolId)))
    .get();

  if (!applicant) {
    return c.json({ error: 'Applicant record not found' }, 404);
  }

  const vacancy = await db
    .select()
    .from(staffVacancies)
    .where(eq(staffVacancies.id, applicant.vacancyId))
    .get();

  const school = await db.select().from(schools).where(eq(schools.id, schoolId)).get();

  const body = await c.req.json<{
    basicSalaryMonthlyRupees?: number;
    grossSalaryMonthlyRupees?: number;
    reportingDate?: string;
    probationMonths?: number;
  }>();

  const offerData: StaffOfferLetterData = {
    school: {
      name: school?.name || 'The Heritage Academy',
      address: 'Institutional Area, Vasant Kunj, New Delhi 110070',
      contact: 'hr@heritage.edu.in',
      board: 'CBSE Affiliation No. 2130842',
    },
    referenceNumber: `THA/OFFER/${new Date().getFullYear()}/${applicantId.slice(-4).toUpperCase()}`,
    date: new Date().toISOString().substring(0, 10),
    candidateName: applicant.applicantName,
    designation: vacancy?.jobTitle || 'Faculty Educator',
    department: vacancy?.department || 'Academic Instruction',
    reportingDate: body.reportingDate || '2026-12-01',
    basicSalaryMonthlyRupees: body.basicSalaryMonthlyRupees || 35000,
    grossSalaryMonthlyRupees: body.grossSalaryMonthlyRupees || 55000,
    probationMonths: body.probationMonths || 6,
    signatoryName: 'Dr. S. K. Roy',
    signatoryTitle: 'Principal & Executive Director',
  };

  const pdfBytes = await generateStaffOfferLetterPdf(offerData);

  // Update applicant stage to 'offered'
  await db
    .update(staffApplicants)
    .set({ currentStage: 'offered' })
    .where(eq(staffApplicants.id, applicantId));

  return new Response(pdfBytes, {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="OfferLetter_${applicant.applicantName.replace(/\s+/g, '_')}.pdf"`,
    },
  });
});

/**
 * GET /api/hr/compliance
 */
hrLifecycleRouter.get('/compliance', async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);

  const checks = await db
    .select({
      id: staffComplianceChecks.id,
      staffId: staffComplianceChecks.staffId,
      staffFirstName: staff.firstName,
      staffLastName: staff.lastName,
      designation: staff.designation,
      checkType: staffComplianceChecks.checkType,
      status: staffComplianceChecks.status,
      verificationDate: staffComplianceChecks.verificationDate,
      validUntil: staffComplianceChecks.validUntil,
      referenceNumber: staffComplianceChecks.referenceNumber,
    })
    .from(staffComplianceChecks)
    .leftJoin(staff, eq(staffComplianceChecks.staffId, staff.id))
    .where(eq(staffComplianceChecks.schoolId, schoolId))
    .orderBy(desc(staffComplianceChecks.createdAt))
    .all();

  const enrichedChecks = checks.map((ch) => ({
    ...ch,
    staffName: `${ch.staffFirstName || ''} ${ch.staffLastName || ''}`.trim() || 'Staff Member',
  }));

  return c.json({ items: enrichedChecks });
});

/**
 * GET /api/hr/duty-rosters
 */
hrLifecycleRouter.get('/duty-rosters', async (c) => {
  const schoolId = c.get('schoolId');
  const date = c.req.query('date') || new Date().toISOString().substring(0, 10);
  const db = drizzle(c.env.DB);

  const rosters = await db
    .select({
      id: staffDutyRosters.id,
      staffId: staffDutyRosters.staffId,
      staffFirstName: staff.firstName,
      staffLastName: staff.lastName,
      dutyType: staffDutyRosters.dutyType,
      location: staffDutyRosters.location,
      dutyDate: staffDutyRosters.dutyDate,
      startTime: staffDutyRosters.startTime,
      endTime: staffDutyRosters.endTime,
      status: staffDutyRosters.status,
    })
    .from(staffDutyRosters)
    .leftJoin(staff, eq(staffDutyRosters.staffId, staff.id))
    .where(and(eq(staffDutyRosters.schoolId, schoolId), eq(staffDutyRosters.dutyDate, date)))
    .all();

  const enrichedRosters = rosters.map((r) => ({
    ...r,
    staffName: `${r.staffFirstName || ''} ${r.staffLastName || ''}`.trim() || 'Staff Member',
  }));

  return c.json({ items: enrichedRosters });

  return c.json({ items: rosters });
});

/**
 * POST /api/hr/duty-rosters
 */
hrLifecycleRouter.post('/duty-rosters', async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);

  const body = await c.req.json<{
    staffId: string;
    dutyType: string;
    location: string;
    dutyDate: string;
    startTime: string;
    endTime: string;
  }>();

  const newId = `dtr_${generateRandomHex(8)}`;
  const now = new Date().toISOString();

  await db.insert(staffDutyRosters).values({
    id: newId,
    schoolId,
    staffId: body.staffId,
    dutyType: body.dutyType,
    location: body.location,
    dutyDate: body.dutyDate,
    startTime: body.startTime,
    endTime: body.endTime,
    status: 'assigned',
    createdAt: now,
  });

  return c.json({ success: true, id: newId }, 201);
});

/**
 * POST /api/hr/biometric/import
 * Ingests device punch logs
 */
hrLifecycleRouter.post('/biometric/import', async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);

  const body = await c.req.json<{
    punches: Array<{
      staffId: string;
      deviceId: string;
      timestamp: string;
      punchType: 'in' | 'out';
      source?: string;
    }>;
  }>();

  const now = new Date().toISOString();
  let inserted = 0;

  for (const p of body.punches || []) {
    await db.insert(biometricAttendanceLogs).values({
      id: `bio_${generateRandomHex(8)}`,
      schoolId,
      staffId: p.staffId,
      deviceId: p.deviceId,
      timestamp: p.timestamp,
      punchType: p.punchType,
      source: p.source || 'biometric',
      createdAt: now,
    });
    inserted++;
  }

  return c.json({ success: true, count: inserted });
});

/**
 * POST /api/hr/regularisation
 */
hrLifecycleRouter.post('/regularisation', async (c) => {
  const schoolId = c.get('schoolId');
  const userId = c.get('userId');
  const db = drizzle(c.env.DB);

  const body = await c.req.json<{
    date: string;
    reason: string;
    requestedInTime?: string;
    requestedOutTime?: string;
  }>();

  const newId = `reg_${generateRandomHex(8)}`;
  const now = new Date().toISOString();

  await db.insert(attendanceRegularisations).values({
    id: newId,
    schoolId,
    staffId: userId,
    date: body.date,
    reason: body.reason,
    requestedInTime: body.requestedInTime || null,
    requestedOutTime: body.requestedOutTime || null,
    status: 'pending',
    createdAt: now,
  });

  return c.json({ success: true, id: newId }, 201);
});

/**
 * GET /api/hr/maintenance
 */
hrLifecycleRouter.get('/maintenance', async (c) => {
  const schoolId = c.get('schoolId');
  const status = c.req.query('status');
  const db = drizzle(c.env.DB);

  let query = db.select().from(facilityMaintenanceTickets).where(eq(facilityMaintenanceTickets.schoolId, schoolId)).$dynamic();
  if (status) query = query.where(eq(facilityMaintenanceTickets.status, status));

  const items = await query.orderBy(desc(facilityMaintenanceTickets.createdAt)).all();
  return c.json({ items });
});

/**
 * POST /api/hr/maintenance
 */
hrLifecycleRouter.post('/maintenance', async (c) => {
  const schoolId = c.get('schoolId');
  const userId = c.get('userId');
  const db = drizzle(c.env.DB);

  const body = await c.req.json<{
    category: string;
    priority?: string;
    location: string;
    title: string;
    description: string;
    photoUrl?: string;
  }>();

  const countRow = await db.select().from(facilityMaintenanceTickets).where(eq(facilityMaintenanceTickets.schoolId, schoolId)).all();
  const ticketNumber = `MNT-${new Date().getFullYear()}-${(countRow.length + 1).toString().padStart(4, '0')}`;
  const newId = `mnt_${generateRandomHex(8)}`;
  const now = new Date().toISOString();

  await db.insert(facilityMaintenanceTickets).values({
    id: newId,
    schoolId,
    ticketNumber,
    category: body.category,
    priority: body.priority || 'medium',
    location: body.location,
    title: body.title,
    description: body.description,
    reportedByUserId: userId,
    status: 'open',
    photoUrl: body.photoUrl || null,
    createdAt: now,
  });

  return c.json({ success: true, ticketNumber, id: newId }, 201);
});
