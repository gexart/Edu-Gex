import { ROLE_DEFS } from '@edugex/core';
import { authDrizzle, schema, withPlatform } from '@edugex/db';
import { and, eq } from 'drizzle-orm';
import { Hono } from 'hono';
import { z } from 'zod';
import { invalidate, scopes } from '../lib/cache';
import { badRequest, forbidden, unauthorized } from '../lib/errors';
import type { AppEnv } from '../types';

export const meRoutes = new Hono<AppEnv>();

/** Who am I, in which school, with which permissions (drives the role-aware UI). */
meRoutes.get('/', async (c) => {
  const userId = c.get('userId');
  if (!userId) throw unauthorized();
  const member = c.get('member');
  const tenant = c.get('tenant');
  const home =
    member?.roles.map((r) => ROLE_DEFS[r].home)[0] ??
    (c.get('isPlatformAdmin') ? 'platform' : null);
  return c.json({
    userId,
    isPlatformAdmin: c.get('isPlatformAdmin'),
    impersonatedBy: c.get('impersonatedBy'),
    tenant,
    member: member && {
      membershipId: member.membershipId,
      displayName: member.displayName,
      roles: member.roles,
      customRoleKeys: member.customRoleKeys,
      perms: member.perms,
      sectionIds: member.sectionIds,
      childStudentIds: member.childStudentIds,
      studentId: member.studentId,
      staffId: member.staffId,
      requiresMfa: member.requiresMfa,
      mfaEnabled: member.mfaEnabled,
    },
    home,
  });
});

/** Schools this user belongs to (school switcher). Restricted to the caller's own user id. */
meRoutes.get('/schools', async (c) => {
  const userId = c.get('userId');
  if (!userId) throw unauthorized();
  const rows = await withPlatform(
    c.get('deps').db,
    { userId, reason: 'list own memberships' },
    (tx) =>
      tx
        .select({
          schoolId: schema.school.id,
          slug: schema.school.slug,
          name: schema.school.name,
          displayName: schema.membership.displayName,
        })
        .from(schema.membership)
        .innerJoin(schema.school, eq(schema.school.id, schema.membership.schoolId))
        .where(and(eq(schema.membership.userId, userId), eq(schema.membership.status, 'active'))),
    { readOnly: true },
  );
  return c.json({ items: rows });
});

meRoutes.post('/active-school', async (c) => {
  const userId = c.get('userId');
  const sessionId = c.get('sessionId');
  if (!userId || !sessionId) throw unauthorized();
  const body = z.object({ schoolId: z.uuid() }).safeParse(await c.req.json().catch(() => null));
  if (!body.success) throw badRequest('schoolId required');
  const ok = await withPlatform(
    c.get('deps').db,
    { userId, reason: 'switch active school' },
    async (tx) =>
      (
        await tx
          .select({ id: schema.membership.id })
          .from(schema.membership)
          .where(
            and(
              eq(schema.membership.userId, userId),
              eq(schema.membership.schoolId, body.data.schoolId),
              eq(schema.membership.status, 'active'),
            ),
          )
          .limit(1)
      ).length > 0,
    { readOnly: true },
  );
  if (!ok) throw forbidden('You are not a member of that school');
  await authDrizzle(c.get('deps').db)
    .update(schema.authSession)
    .set({ activeSchoolId: body.data.schoolId })
    .where(eq(schema.authSession.id, sessionId));
  await invalidate(c.get('deps').kv, scopes.perms(body.data.schoolId));
  return c.json({ ok: true });
});

/** Device/session management. */
meRoutes.get('/sessions', async (c) => {
  const userId = c.get('userId');
  if (!userId) throw unauthorized();
  const rows = await authDrizzle(c.get('deps').db)
    .select({
      id: schema.authSession.id,
      createdAt: schema.authSession.createdAt,
      updatedAt: schema.authSession.updatedAt,
      expiresAt: schema.authSession.expiresAt,
      ipAddress: schema.authSession.ipAddress,
      userAgent: schema.authSession.userAgent,
    })
    .from(schema.authSession)
    .where(eq(schema.authSession.userId, userId));
  return c.json({ items: rows.map((r) => ({ ...r, current: r.id === c.get('sessionId') })) });
});

meRoutes.delete('/sessions/:id', async (c) => {
  const userId = c.get('userId');
  if (!userId) throw unauthorized();
  await authDrizzle(c.get('deps').db)
    .delete(schema.authSession)
    .where(
      and(eq(schema.authSession.id, c.req.param('id')), eq(schema.authSession.userId, userId)),
    );
  return c.body(null, 204);
});
