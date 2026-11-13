import { Hono } from 'hono';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/d1';
import {
  schoolProfileSchema,
  academicYearSchema,
  termSchema,
  holidaySchema,
  houseSchema,
  gradingSchemeSchema,
  notificationSettingsSchema,
} from '@edugex/shared';
import {
  schools,
  academicYears,
  terms,
  holidays,
  houses,
  gradingSchemes,
} from '../db/schema.ts';
import { requireAuth, requirePermission } from '../middleware/auth.ts';
import { logAuditEvent } from '../middleware/audit.ts';
import { generateRandomHex } from '../auth/crypto.ts';

import type { AppEnv } from '../types.ts';

export const schoolRouter = new Hono<AppEnv>();

// Ensure authenticated
schoolRouter.use('*', requireAuth());

/**
 * GET /api/school/profile
 */
schoolRouter.get('/profile', requirePermission('schools', 'read'), async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);
  const found = await db.select().from(schools).where(eq(schools.id, schoolId)).limit(1);
  if (!found[0]) return c.json({ error: 'School not found' }, 404);

  const school = found[0];
  return c.json({
    ...school,
    address: JSON.parse(school.addressJson),
    letterhead: JSON.parse(school.letterheadJson),
    notificationSettings: school.notificationSettingsJson ? JSON.parse(school.notificationSettingsJson) : null,
  });
});

/**
 * PUT /api/school/profile
 */
schoolRouter.put('/profile', requirePermission('schools', 'update'), async (c) => {
  const schoolId = c.get('schoolId');
  const body = await c.req.json();
  const parseResult = schoolProfileSchema.safeParse(body);
  if (!parseResult.success) {
    return c.json({ error: 'Validation failed', details: parseResult.error.format() }, 400);
  }

  const data = parseResult.data;
  const db = drizzle(c.env.DB);
  const current = (await db.select().from(schools).where(eq(schools.id, schoolId)).limit(1))[0];

  const updated = {
    name: data.name,
    code: data.code,
    affiliationNumber: data.affiliationNumber,
    board: data.board,
    logoUrl: data.logoUrl ?? null,
    email: data.email,
    phone: data.phone,
    website: data.website ?? null,
    addressJson: JSON.stringify(data.address),
    letterheadJson: JSON.stringify(data.letterhead),
    admissionNoPattern: data.admissionNoPattern,
    admissionNoPrefix: data.admissionNoPrefix,
    currency: data.currency,
    timezone: data.timezone,
    updatedAt: new Date().toISOString(),
  };

  await db.update(schools).set(updated).where(eq(schools.id, schoolId));

  await logAuditEvent(c, {
    action: 'update_school_profile',
    resource: 'schools',
    resourceId: schoolId,
    oldValues: current ? { name: current.name, code: current.code } : null,
    newValues: { name: data.name, code: data.code },
  });

  return c.json({ success: true, message: 'School profile updated successfully' });
});

/**
 * GET /api/school/academic-years
 */
schoolRouter.get('/academic-years', requirePermission('settings', 'read'), async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);
  const items = await db.select().from(academicYears).where(eq(academicYears.schoolId, schoolId));
  return c.json(items);
});

/**
 * POST /api/school/academic-years
 */
schoolRouter.post('/academic-years', requirePermission('settings', 'update'), async (c) => {
  const schoolId = c.get('schoolId');
  const body = await c.req.json();
  const parseResult = academicYearSchema.safeParse(body);
  if (!parseResult.success) return c.json({ error: 'Validation failed' }, 400);

  const db = drizzle(c.env.DB);
  const id = `ay_${Date.now()}_${generateRandomHex(3)}`;

  if (parseResult.data.isCurrent) {
    // Unset current flag on existing years
    await db.update(academicYears).set({ isCurrent: false }).where(eq(academicYears.schoolId, schoolId));
  }

  await db.insert(academicYears).values({
    id,
    schoolId,
    name: parseResult.data.name,
    startDate: parseResult.data.startDate,
    endDate: parseResult.data.endDate,
    isCurrent: parseResult.data.isCurrent,
    createdAt: new Date().toISOString(),
  });

  await logAuditEvent(c, {
    action: 'create_academic_year',
    resource: 'academic_years',
    resourceId: id,
    newValues: parseResult.data,
  });

  return c.json({ success: true, id }, 201);
});

/**
 * GET /api/school/terms
 */
schoolRouter.get('/terms', requirePermission('settings', 'read'), async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);
  const items = await db.select().from(terms).where(eq(terms.schoolId, schoolId));
  return c.json(items);
});

/**
 * POST /api/school/terms
 */
schoolRouter.post('/terms', requirePermission('settings', 'update'), async (c) => {
  const schoolId = c.get('schoolId');
  const body = await c.req.json();
  const parseResult = termSchema.safeParse(body);
  if (!parseResult.success) return c.json({ error: 'Validation failed' }, 400);

  const db = drizzle(c.env.DB);
  const id = `trm_${Date.now()}_${generateRandomHex(3)}`;

  await db.insert(terms).values({
    id,
    schoolId,
    academicYearId: parseResult.data.academicYearId,
    name: parseResult.data.name,
    startDate: parseResult.data.startDate,
    endDate: parseResult.data.endDate,
  });

  return c.json({ success: true, id }, 201);
});

/**
 * GET /api/school/holidays
 */
schoolRouter.get('/holidays', requirePermission('settings', 'read'), async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);
  const items = await db.select().from(holidays).where(eq(holidays.schoolId, schoolId));
  return c.json(items);
});

/**
 * POST /api/school/holidays
 */
schoolRouter.post('/holidays', requirePermission('settings', 'update'), async (c) => {
  const schoolId = c.get('schoolId');
  const body = await c.req.json();
  const parseResult = holidaySchema.safeParse(body);
  if (!parseResult.success) return c.json({ error: 'Validation failed' }, 400);

  const db = drizzle(c.env.DB);
  const id = `hol_${Date.now()}_${generateRandomHex(3)}`;

  await db.insert(holidays).values({
    id,
    schoolId,
    academicYearId: parseResult.data.academicYearId,
    name: parseResult.data.name,
    startDate: parseResult.data.startDate,
    endDate: parseResult.data.endDate,
    type: parseResult.data.type,
  });

  return c.json({ success: true, id }, 201);
});

/**
 * GET /api/school/houses
 */
schoolRouter.get('/houses', requirePermission('settings', 'read'), async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);
  const items = await db.select().from(houses).where(eq(houses.schoolId, schoolId));
  return c.json(items);
});

/**
 * POST /api/school/houses
 */
schoolRouter.post('/houses', requirePermission('settings', 'update'), async (c) => {
  const schoolId = c.get('schoolId');
  const body = await c.req.json();
  const parseResult = houseSchema.safeParse(body);
  if (!parseResult.success) return c.json({ error: 'Validation failed' }, 400);

  const db = drizzle(c.env.DB);
  const id = `hse_${Date.now()}_${generateRandomHex(3)}`;

  await db.insert(houses).values({
    id,
    schoolId,
    name: parseResult.data.name,
    color: parseResult.data.color,
    motto: parseResult.data.motto ?? null,
  });

  return c.json({ success: true, id }, 201);
});

/**
 * GET /api/school/grading-schemes
 */
schoolRouter.get('/grading-schemes', requirePermission('settings', 'read'), async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);
  const items = await db.select().from(gradingSchemes).where(eq(gradingSchemes.schoolId, schoolId));
  return c.json(
    items.map((i) => ({
      ...i,
      grades: JSON.parse(i.gradesJson),
    }))
  );
});

/**
 * POST /api/school/grading-schemes
 */
schoolRouter.post('/grading-schemes', requirePermission('settings', 'update'), async (c) => {
  const schoolId = c.get('schoolId');
  const body = await c.req.json();
  const parseResult = gradingSchemeSchema.safeParse(body);
  if (!parseResult.success) return c.json({ error: 'Validation failed' }, 400);

  const db = drizzle(c.env.DB);
  const id = `gs_${Date.now()}_${generateRandomHex(3)}`;

  await db.insert(gradingSchemes).values({
    id,
    schoolId,
    name: parseResult.data.name,
    type: parseResult.data.type,
    isDefault: parseResult.data.isDefault,
    gradesJson: JSON.stringify(parseResult.data.grades),
  });

  return c.json({ success: true, id }, 201);
});

/**
 * PUT /api/school/notification-settings
 */
schoolRouter.put('/notification-settings', requirePermission('settings', 'update'), async (c) => {
  const schoolId = c.get('schoolId');
  const body = await c.req.json();
  const parseResult = notificationSettingsSchema.safeParse(body);
  if (!parseResult.success) return c.json({ error: 'Validation failed' }, 400);

  const db = drizzle(c.env.DB);
  await db
    .update(schools)
    .set({
      notificationSettingsJson: JSON.stringify(parseResult.data),
      updatedAt: new Date().toISOString(),
    })
    .where(eq(schools.id, schoolId));

  return c.json({ success: true, message: 'Notification settings updated' });
});