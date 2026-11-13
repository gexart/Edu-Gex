import { Hono } from 'hono';
import { eq, and, desc } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/d1';
import {
  studentHealthProfiles,
  infirmaryVisits,
  studentHealthScreenings,
  studentIep,
  students,
} from '../db/schema.ts';
import { requireAuth } from '../middleware/auth.ts';
import { generateRandomHex } from '../auth/crypto.ts';
import { logAuditEvent } from '../middleware/audit.ts';
import type { AppEnv } from '../types.ts';

export const healthRouter = new Hono<AppEnv>();

healthRouter.use('*', requireAuth());

/**
 * GET /api/health/profile/:studentId
 */
healthRouter.get('/profile/:studentId', async (c) => {
  const schoolId = c.get('schoolId');
  const studentId = c.req.param('studentId');
  const db = drizzle(c.env.DB);

  const profile = await db
    .select()
    .from(studentHealthProfiles)
    .where(and(eq(studentHealthProfiles.schoolId, schoolId), eq(studentHealthProfiles.studentId, studentId)))
    .get();

  return c.json(profile || null);
});

/**
 * PUT /api/health/profile/:studentId
 */
healthRouter.put('/profile/:studentId', async (c) => {
  const schoolId = c.get('schoolId');
  const studentId = c.req.param('studentId');
  const db = drizzle(c.env.DB);

  const body = await c.req.json<{
    bloodGroup?: string;
    allergies?: string;
    knownConditions?: string;
    currentMedications?: string;
    emergencyContactName: string;
    emergencyContactPhone: string;
    familyDoctorName?: string;
    familyDoctorPhone?: string;
    dietaryPreferences?: string;
  }>();

  const existing = await db
    .select()
    .from(studentHealthProfiles)
    .where(and(eq(studentHealthProfiles.schoolId, schoolId), eq(studentHealthProfiles.studentId, studentId)))
    .get();

  const now = new Date().toISOString();

  if (existing) {
    await db
      .update(studentHealthProfiles)
      .set({
        bloodGroup: body.bloodGroup || existing.bloodGroup,
        allergies: body.allergies ?? existing.allergies,
        knownConditions: body.knownConditions ?? existing.knownConditions,
        currentMedications: body.currentMedications ?? existing.currentMedications,
        emergencyContactName: body.emergencyContactName,
        emergencyContactPhone: body.emergencyContactPhone,
        familyDoctorName: body.familyDoctorName ?? existing.familyDoctorName,
        familyDoctorPhone: body.familyDoctorPhone ?? existing.familyDoctorPhone,
        dietaryPreferences: body.dietaryPreferences ?? existing.dietaryPreferences,
        updatedAt: now,
      })
      .where(eq(studentHealthProfiles.id, existing.id));
  } else {
    await db.insert(studentHealthProfiles).values({
      id: `hp_${generateRandomHex(8)}`,
      schoolId,
      studentId,
      bloodGroup: body.bloodGroup || null,
      allergies: body.allergies || null,
      knownConditions: body.knownConditions || null,
      currentMedications: body.currentMedications || null,
      emergencyContactName: body.emergencyContactName,
      emergencyContactPhone: body.emergencyContactPhone,
      familyDoctorName: body.familyDoctorName || null,
      familyDoctorPhone: body.familyDoctorPhone || null,
      dietaryPreferences: body.dietaryPreferences || null,
      parentalConsentDate: now.substring(0, 10),
      updatedAt: now,
    });
  }

  await logAuditEvent(c, {
    action: 'UPDATE',
    resource: 'student_health_profile',
    resourceId: studentId,
    newValues: { allergies: body.allergies },
  });

  return c.json({ success: true, message: 'Health profile updated' });
});

/**
 * GET /api/health/infirmary
 * List infirmary visit logs
 */
healthRouter.get('/infirmary', async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);

  const visits = await db
    .select({
      id: infirmaryVisits.id,
      studentId: infirmaryVisits.studentId,
      visitDate: infirmaryVisits.visitDate,
      symptoms: infirmaryVisits.symptoms,
      temperature: infirmaryVisits.temperature,
      bloodPressure: infirmaryVisits.bloodPressure,
      treatmentGiven: infirmaryVisits.treatmentGiven,
      medicineDispensed: infirmaryVisits.medicineDispensed,
      restDurationMinutes: infirmaryVisits.restDurationMinutes,
      parentNotified: infirmaryVisits.parentNotified,
      sentHome: infirmaryVisits.sentHome,
      remarks: infirmaryVisits.remarks,
    })
    .from(infirmaryVisits)
    .where(eq(infirmaryVisits.schoolId, schoolId))
    .orderBy(desc(infirmaryVisits.visitDate))
    .limit(50)
    .all();

  const studentsList = await db.select().from(students).where(eq(students.schoolId, schoolId)).all();
  const studentMap = new Map(studentsList.map((s) => [s.id, s]));

  const enriched = visits.map((v) => {
    const s = studentMap.get(v.studentId);
    return {
      ...v,
      studentName: s ? `${s.firstName} ${s.lastName}`.trim() : 'Unknown Student',
      admissionNo: s?.admissionNo || '-',
    };
  });

  return c.json(enriched);
});

/**
 * POST /api/health/infirmary
 * Record infirmary visit by Nurse / Medical Officer
 */
healthRouter.post('/infirmary', async (c) => {
  const schoolId = c.get('schoolId');
  const userId = c.get('userId');
  const db = drizzle(c.env.DB);

  const body = await c.req.json<{
    studentId: string;
    symptoms: string;
    temperature?: number;
    bloodPressure?: string;
    treatmentGiven: string;
    medicineDispensed?: string;
    restDurationMinutes?: number;
    parentNotified?: boolean;
    sentHome?: boolean;
    remarks?: string;
  }>();

  const id = `inf_${generateRandomHex(8)}`;
  const now = new Date().toISOString();

  await db.insert(infirmaryVisits).values({
    id,
    schoolId,
    studentId: body.studentId,
    visitDate: now,
    symptoms: body.symptoms,
    temperature: body.temperature || null,
    bloodPressure: body.bloodPressure || null,
    treatmentGiven: body.treatmentGiven,
    medicineDispensed: body.medicineDispensed || null,
    restDurationMinutes: body.restDurationMinutes || 0,
    parentNotified: body.parentNotified || false,
    sentHome: body.sentHome || false,
    attendedByStaffId: userId,
    remarks: body.remarks || null,
  });

  return c.json({ success: true, visitId: id });
});

/**
 * GET /api/health/screenings/:studentId
 */
healthRouter.get('/screenings/:studentId', async (c) => {
  const schoolId = c.get('schoolId');
  const studentId = c.req.param('studentId');
  const db = drizzle(c.env.DB);

  const screenings = await db
    .select()
    .from(studentHealthScreenings)
    .where(and(eq(studentHealthScreenings.schoolId, schoolId), eq(studentHealthScreenings.studentId, studentId)))
    .orderBy(desc(studentHealthScreenings.screeningDate))
    .all();

  return c.json(screenings);
});

/**
 * POST /api/health/screenings
 */
healthRouter.post('/screenings', async (c) => {
  const schoolId = c.get('schoolId');
  const userId = c.get('userId');
  const db = drizzle(c.env.DB);

  const body = await c.req.json<{
    studentId: string;
    screeningType: 'annual_checkup' | 'vision' | 'dental' | 'hearing' | 'bmi';
    heightCm?: number;
    weightKg?: number;
    visionLeft?: string;
    visionRight?: string;
    findings?: string;
    followUpRequired?: boolean;
  }>();

  let bmi: number | null = null;
  if (body.heightCm && body.weightKg) {
    const heightM = body.heightCm / 100;
    bmi = Math.round((body.weightKg / (heightM * heightM)) * 10) / 10;
  }

  const id = `scr_${generateRandomHex(8)}`;
  const now = new Date().toISOString();

  await db.insert(studentHealthScreenings).values({
    id,
    schoolId,
    studentId: body.studentId,
    screeningType: body.screeningType,
    screeningDate: now.substring(0, 10),
    heightCm: body.heightCm || null,
    weightKg: body.weightKg || null,
    bmi,
    visionLeft: body.visionLeft || null,
    visionRight: body.visionRight || null,
    findings: body.findings || null,
    followUpRequired: body.followUpRequired || false,
    conductedByStaffId: userId,
    createdAt: now,
  });

  return c.json({ success: true, screeningId: id, bmi });
});

/**
 * GET /api/health/iep/:studentId
 */
healthRouter.get('/iep/:studentId', async (c) => {
  const schoolId = c.get('schoolId');
  const studentId = c.req.param('studentId');
  const db = drizzle(c.env.DB);

  const iep = await db
    .select()
    .from(studentIep)
    .where(and(eq(studentIep.schoolId, schoolId), eq(studentIep.studentId, studentId)))
    .get();

  return c.json(iep || null);
});

/**
 * POST /api/health/iep
 */
healthRouter.post('/iep', async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);

  const body = await c.req.json<{
    studentId: string;
    diagnosis: string;
    goals: string;
    accommodations: string;
    shadowTeacherStaffId?: string;
    startDate: string;
    reviewDate?: string;
  }>();

  const id = `iep_${generateRandomHex(8)}`;
  const now = new Date().toISOString();

  await db.insert(studentIep).values({
    id,
    schoolId,
    studentId: body.studentId,
    diagnosis: body.diagnosis,
    goals: body.goals,
    accommodations: body.accommodations,
    shadowTeacherStaffId: body.shadowTeacherStaffId || null,
    startDate: body.startDate,
    reviewDate: body.reviewDate || null,
    progressNotes: 'Initial Individual Education Plan formulated.',
    status: 'active',
    createdAt: now,
  });

  return c.json({ success: true, iepId: id });
});
