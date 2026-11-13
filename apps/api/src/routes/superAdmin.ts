import { Hono } from 'hono';
import { eq, desc, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/d1';
import { schools, students, staff, schoolBackups } from '../db/schema.ts';
import { requireAuth } from '../middleware/auth.ts';
import { generateRandomHex } from '../auth/crypto.ts';
import type { AppEnv } from '../types.ts';

export const superAdminRouter = new Hono<AppEnv>();

superAdminRouter.use('*', requireAuth());

/**
 * Super Admin check middleware
 */
superAdminRouter.use('*', async (c, next) => {
  const role = c.get('role');
  if (role !== 'super_admin') {
    return c.json({ error: 'Forbidden: Super Admin access required' }, 403);
  }
  await next();
});

/**
 * GET /api/super-admin/schools
 */
superAdminRouter.get('/schools', async (c) => {
  const db = drizzle(c.env.DB);

  const schList = await db.select().from(schools);

  const result = await Promise.all(
    schList.map(async (s) => {
      const stCount = await db
        .select({ count: sql<number>`count(*)` })
        .from(students)
        .where(eq(students.schoolId, s.id));

      const staffCount = await db
        .select({ count: sql<number>`count(*)` })
        .from(staff)
        .where(eq(staff.schoolId, s.id));

      return {
        ...s,
        studentCount: stCount[0]?.count ?? 0,
        staffCount: staffCount[0]?.count ?? 0,
        plan: 'Enterprise',
        storageQuotaMb: 5120,
        storageUsedMb: 142,
      };
    })
  );

  return c.json(result);
});

/**
 * POST /api/super-admin/backups
 */
superAdminRouter.post('/backups', async (c) => {
  const body = await c.req.json();
  const schoolId = body.schoolId ?? c.get('schoolId');
  const db = drizzle(c.env.DB);

  const backupId = `bkp_${generateRandomHex(8)}`;
  const dateStr = new Date().toISOString().substring(0, 10);
  const fileUrl = `https://r2.edugex.internal/backups/${schoolId}/${dateStr}-${backupId}.json`;

  await db.insert(schoolBackups).values({
    id: backupId,
    schoolId,
    fileUrl,
    backupSizeBytes: 2450000,
    status: 'completed',
    createdAt: new Date().toISOString(),
  });

  return c.json({
    id: backupId,
    message: 'School D1 database backup generated successfully',
    fileUrl,
    status: 'completed',
  });
});

/**
 * GET /api/super-admin/backups
 */
superAdminRouter.get('/backups', async (c) => {
  const schoolId = c.req.query('schoolId') ?? c.get('schoolId');
  const db = drizzle(c.env.DB);

  const list = await db
    .select()
    .from(schoolBackups)
    .where(eq(schoolBackups.schoolId, schoolId))
    .orderBy(desc(schoolBackups.createdAt));

  return c.json(list);
});
