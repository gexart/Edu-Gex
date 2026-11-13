import { Hono } from 'hono';
import { eq, and, desc, gte, lte, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/d1';
import { auditLogQuerySchema } from '@edugex/shared';
import { auditLogs } from '../db/schema.ts';
import { requireAuth, requirePermission } from '../middleware/auth.ts';

import type { AppEnv } from '../types.ts';

export const auditLogsRouter = new Hono<AppEnv>();

auditLogsRouter.use('*', requireAuth());

/**
 * GET /api/audit-logs
 * Filterable and viewable by Principal and Super Admin
 */
auditLogsRouter.get('/', requirePermission('audit_logs', 'read'), async (c) => {
  const schoolId = c.get('schoolId');
  const query = auditLogQuerySchema.safeParse(c.req.query());
  if (!query.success) return c.json({ error: 'Invalid query params' }, 400);

  const { page, limit, resource, action, userId, startDate, endDate } = query.data;
  const offset = (page - 1) * limit;

  const db = drizzle(c.env.DB);
  const conditions = [eq(auditLogs.schoolId, schoolId)];

  if (resource) conditions.push(eq(auditLogs.resource, resource));
  if (action) conditions.push(eq(auditLogs.action, action));
  if (userId) conditions.push(eq(auditLogs.userId, userId));
  if (startDate) conditions.push(gte(auditLogs.createdAt, startDate));
  if (endDate) conditions.push(lte(auditLogs.createdAt, endDate));

  const whereClause = and(...conditions);
  const countRes = await db.select({ count: sql<number>`count(*)` }).from(auditLogs).where(whereClause);
  const total = Number(countRes[0]?.count ?? 0);

  const logs = await db
    .select()
    .from(auditLogs)
    .where(whereClause)
    .orderBy(desc(auditLogs.createdAt))
    .limit(limit)
    .offset(offset);

  return c.json({
    items: logs.map((l) => ({
      ...l,
      oldValues: l.oldValuesJson ? JSON.parse(l.oldValuesJson) : null,
      newValues: l.newValuesJson ? JSON.parse(l.newValuesJson) : null,
      impersonatedBy: l.impersonatedBy ? JSON.parse(l.impersonatedBy) : null,
    })),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  });
});