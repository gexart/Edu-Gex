import { Hono } from 'hono';
import { eq, and, like, or, sql, asc } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/d1';
import { staffMasterSchema } from '@edugex/shared';
import { staff } from '../db/schema.ts';
import { requireAuth, requirePermission } from '../middleware/auth.ts';
import { logAuditEvent } from '../middleware/audit.ts';
import { generateRandomHex } from '../auth/crypto.ts';

import type { AppEnv } from '../types.ts';

export const staffRouter = new Hono<AppEnv>();

staffRouter.use('*', requireAuth());

/**
 * GET /api/staff
 */
staffRouter.get('/', requirePermission('staff', 'read'), async (c) => {
  const schoolId = c.get('schoolId');
  const page = Math.max(1, parseInt(c.req.query('page') ?? '1', 10));
  const limit = Math.min(100, Math.max(1, parseInt(c.req.query('limit') ?? '20', 10)));
  const offset = (page - 1) * limit;

  const search = c.req.query('search')?.trim();
  const department = c.req.query('department');
  const isTeaching = c.req.query('isTeaching');

  const db = drizzle(c.env.DB);
  const conditions = [eq(staff.schoolId, schoolId)];

  if (department) {
    conditions.push(eq(staff.department, department));
  }
  if (isTeaching !== undefined && isTeaching !== '') {
    conditions.push(eq(staff.isTeaching, isTeaching === 'true' || isTeaching === '1'));
  }
  if (search) {
    const pattern = `%${search}%`;
    conditions.push(
      or(
        like(staff.firstName, pattern),
        like(staff.lastName, pattern),
        like(staff.empCode, pattern),
        like(staff.email, pattern),
        like(staff.designation, pattern)
      )!
    );
  }

  const whereClause = and(...conditions);

  const countResult = await db.select({ count: sql<number>`count(*)` }).from(staff).where(whereClause);
  const total = Number(countResult[0]?.count ?? 0);

  const staffList = await db
    .select()
    .from(staff)
    .where(whereClause)
    .orderBy(asc(staff.firstName))
    .limit(limit)
    .offset(offset);

  return c.json({
    items: staffList.map((s) => ({
      ...s,
      qualifications: s.qualificationsJson ? JSON.parse(s.qualificationsJson) : [],
      address: s.addressJson ? JSON.parse(s.addressJson) : null,
    })),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  });
});

/**
 * GET /api/staff/:id
 */
staffRouter.get('/:id', requirePermission('staff', 'read'), async (c) => {
  const schoolId = c.get('schoolId');
  const id = c.req.param('id');
  const db = drizzle(c.env.DB);

  const found = await db.select().from(staff).where(and(eq(staff.schoolId, schoolId), eq(staff.id, id))).limit(1);
  if (!found[0]) return c.json({ error: 'Staff member not found' }, 404);

  const s = found[0];
  return c.json({
    ...s,
    qualifications: s.qualificationsJson ? JSON.parse(s.qualificationsJson) : [],
    address: s.addressJson ? JSON.parse(s.addressJson) : null,
  });
});

/**
 * POST /api/staff
 */
staffRouter.post('/', requirePermission('staff', 'create'), async (c) => {
  const schoolId = c.get('schoolId');
  const body = await c.req.json();
  const parseResult = staffMasterSchema.safeParse(body);
  if (!parseResult.success) {
    return c.json({ error: 'Validation failed', details: parseResult.error.format() }, 400);
  }

  const d = parseResult.data;
  const db = drizzle(c.env.DB);
  const id = `stf_${Date.now()}_${generateRandomHex(3)}`;

  await db.insert(staff).values({
    id,
    schoolId,
    empCode: d.empCode,
    firstName: d.firstName,
    lastName: d.lastName,
    email: d.email,
    phone: d.phone,
    gender: d.gender,
    dob: d.dob,
    joiningDate: d.joiningDate,
    designation: d.designation,
    department: d.department,
    isTeaching: d.isTeaching,
    qualificationsJson: JSON.stringify(d.qualifications),
    salaryBand: d.salaryBand ?? null,
    photoUrl: d.photoUrl ?? null,
    addressJson: d.address ? JSON.stringify(d.address) : null,
    status: d.status,
    createdAt: new Date().toISOString(),
  });

  await logAuditEvent(c, {
    action: 'create_staff',
    resource: 'staff',
    resourceId: id,
    newValues: { empCode: d.empCode, name: `${d.firstName} ${d.lastName}` },
  });

  return c.json({ success: true, id }, 201);
});

/**
 * PUT /api/staff/:id
 */
staffRouter.put('/:id', requirePermission('staff', 'update'), async (c) => {
  const schoolId = c.get('schoolId');
  const id = c.req.param('id');
  const body = await c.req.json();
  const parseResult = staffMasterSchema.safeParse(body);
  if (!parseResult.success) {
    return c.json({ error: 'Validation failed', details: parseResult.error.format() }, 400);
  }

  const d = parseResult.data;
  const db = drizzle(c.env.DB);

  await db
    .update(staff)
    .set({
      empCode: d.empCode,
      firstName: d.firstName,
      lastName: d.lastName,
      email: d.email,
      phone: d.phone,
      gender: d.gender,
      dob: d.dob,
      joiningDate: d.joiningDate,
      designation: d.designation,
      department: d.department,
      isTeaching: d.isTeaching,
      qualificationsJson: JSON.stringify(d.qualifications),
      salaryBand: d.salaryBand ?? null,
      photoUrl: d.photoUrl ?? null,
      addressJson: d.address ? JSON.stringify(d.address) : null,
      status: d.status,
    })
    .where(and(eq(staff.schoolId, schoolId), eq(staff.id, id)));

  await logAuditEvent(c, {
    action: 'update_staff',
    resource: 'staff',
    resourceId: id,
    newValues: { empCode: d.empCode, name: `${d.firstName} ${d.lastName}` },
  });

  return c.json({ success: true, message: 'Staff member updated' });
});

/**
 * DELETE /api/staff/:id
 */
staffRouter.delete('/:id', requirePermission('staff', 'delete'), async (c) => {
  const schoolId = c.get('schoolId');
  const id = c.req.param('id');
  const db = drizzle(c.env.DB);

  await db.delete(staff).where(and(eq(staff.schoolId, schoolId), eq(staff.id, id)));

  await logAuditEvent(c, {
    action: 'delete_staff',
    resource: 'staff',
    resourceId: id,
  });

  return c.json({ success: true, message: 'Staff member deleted' });
});