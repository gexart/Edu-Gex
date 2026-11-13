import type { Context } from 'hono';
import { drizzle } from 'drizzle-orm/d1';
import { auditLogs } from '../db/schema.ts';
import type { SessionData } from '@edugex/shared';
import { generateRandomHex } from '../auth/crypto.ts';

export interface AuditRecordOptions {
  action: string;
  resource: string;
  resourceId?: string | null;
  oldValues?: Record<string, unknown> | null;
  newValues?: Record<string, unknown> | null;
  schoolId?: string;
  session?: SessionData | null;
}

/**
 * Record an audit trail log entry into Cloudflare D1
 */
export async function logAuditEvent(c: Context, options: AuditRecordOptions): Promise<void> {
  try {
    const env = c.env as { DB: D1Database };
    const db = drizzle(env.DB);
    const session = options.session ?? (c.get('session') as SessionData | undefined);

    const schoolId = options.schoolId ?? c.get('schoolId') ?? session?.schoolId ?? 'platform';
    const userId = session?.userId ?? 'system';
    const userEmail = session?.email ?? 'system@edugex.local';
    const userRole = session?.role ?? 'system';
    const impersonatedBy = session?.impersonatedBy ? JSON.stringify(session.impersonatedBy) : null;

    const ipAddress = c.req.header('CF-Connecting-IP') ?? c.req.header('x-forwarded-for') ?? '127.0.0.1';
    const userAgent = c.req.header('user-agent') ?? 'unknown';

    await db.insert(auditLogs).values({
      id: `aud_${Date.now()}_${generateRandomHex(4)}`,
      schoolId,
      userId,
      userEmail,
      userRole,
      impersonatedBy,
      action: options.action,
      resource: options.resource,
      resourceId: options.resourceId ?? null,
      oldValuesJson: options.oldValues ? JSON.stringify(options.oldValues) : null,
      newValuesJson: options.newValues ? JSON.stringify(options.newValues) : null,
      ipAddress,
      userAgent,
      createdAt: new Date().toISOString(),
    });
  } catch (err) {
    console.error('Failed to write audit log:', err);
    // Audit log failures should not abort main request execution
  }
}

