import { Hono } from 'hono';
import { eq, and, like, or, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/d1';
import { guardianMasterSchema } from '@edugex/shared';
import { guardians, studentGuardians, students } from '../db/schema.ts';
import { requireAuth, requirePermission } from '../middleware/auth.ts';
import { generateRandomHex } from '../auth/crypto.ts';

import type { AppEnv } from '../types.ts';

export const guardiansRouter = new Hono<AppEnv>();

guardiansRouter.use('*', requireAuth());

/**
 * GET /api/guardians
 */
guardiansRouter.get('/', requirePermission('guardians', 'read'), async (c) => {
  const schoolId = c.get('schoolId');
  const search = c.req.query('search')?.trim();
  const page = Math.max(1, parseInt(c.req.query('page') ?? '1', 10));
  const limit = Math.min(100, Math.max(1, parseInt(c.req.query('limit') ?? '20', 10)));
  const offset = (page - 1) * limit;

  const db = drizzle(c.env.DB);
  const conditions = [eq(guardians.schoolId, schoolId)];
  if (search) {
    const pattern = `%${search}%`;
    conditions.push(
      or(like(guardians.name, pattern), like(guardians.phone, pattern), like(guardians.email, pattern))!
    );
  }

  const whereClause = and(...conditions);
  const countRes = await db.select({ count: sql<number>`count(*)` }).from(guardians).where(whereClause);
  const total = Number(countRes[0]?.count ?? 0);

  const items = await db.select().from(guardians).where(whereClause).limit(limit).offset(offset);

  return c.json({
    items: items.map((g) => ({
      ...g,
      address: g.addressJson ? JSON.parse(g.addressJson) : null,
    })),
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  });
});

/**
 * GET /api/guardians/:id
 */
guardiansRouter.get('/:id', requirePermission('guardians', 'read'), async (c) => {
  const schoolId = c.get('schoolId');
  const id = c.req.param('id');
  const db = drizzle(c.env.DB);

  const found = await db.select().from(guardians).where(and(eq(guardians.schoolId, schoolId), eq(guardians.id, id))).limit(1);
  if (!found[0]) return c.json({ error: 'Guardian not found' }, 404);

  const g = found[0];

  // Fetch linked children
  const children = await db
    .select({
      studentId: students.id,
      admissionNo: students.admissionNo,
      firstName: students.firstName,
      lastName: students.lastName,
      classId: students.classId,
      sectionId: students.sectionId,
      isPrimary: studentGuardians.isPrimary,
      isEmergencyContact: studentGuardians.isEmergencyContact,
    })
    .from(studentGuardians)
    .innerJoin(students, eq(studentGuardians.studentId, students.id))
    .where(and(eq(studentGuardians.schoolId, schoolId), eq(studentGuardians.guardianId, id)));

  return c.json({
    ...g,
    address: g.addressJson ? JSON.parse(g.addressJson) : null,
    children,
  });
});

/**
 * POST /api/guardians
 */
guardiansRouter.post('/', requirePermission('guardians', 'create'), async (c) => {
  const schoolId = c.get('schoolId');
  const body = await c.req.json();
  const parseResult = guardianMasterSchema.safeParse(body);
  if (!parseResult.success) {
    return c.json({ error: 'Validation failed', details: parseResult.error.format() }, 400);
  }

  const d = parseResult.data;
  const db = drizzle(c.env.DB);
  const id = `grd_${Date.now()}_${generateRandomHex(3)}`;

  await db.insert(guardians).values({
    id,
    schoolId,
    name: d.name,
    relation: d.relation,
    phone: d.phone,
    email: d.email ?? null,
    occupation: d.occupation ?? null,
    employer: d.employer ?? null,
    annualIncome: d.annualIncome ?? null,
    aadhaarNumber: d.aadhaarNumber ?? null,
    addressJson: d.address ? JSON.stringify(d.address) : null,
    createdAt: new Date().toISOString(),
  });

  return c.json({ success: true, id }, 201);
});