import { ALL_PERMISSIONS, MODULES, ROLE_DEFS, SCOPES, isPermission } from '@edugex/core';
import { newId, schema, withTenant } from '@edugex/db';
import { and, eq } from 'drizzle-orm';
import { Hono, type Context } from 'hono';
import { z } from 'zod';
import { audit } from '../lib/audit';
import { invalidate, scopes } from '../lib/cache';
import { badRequest, conflict, forbidden, notFound } from '../lib/errors';
import { requireMember, requirePerm, tenantCtx } from '../middleware/context';
import type { AppEnv } from '../types';

export const rbacRoutes = new Hono<AppEnv>();
rbacRoutes.use('*', requireMember);

const grantSchema = z.object({
  perm: z.string().refine(isPermission, 'unknown permission'),
  scope: z.enum(SCOPES).refine((s) => s !== 'platform', 'platform scope is reserved'),
});

const bumpPerms = (c: Context<AppEnv>) =>
  invalidate(c.get('deps').kv, scopes.perms(tenantCtx(c).schoolId));

rbacRoutes.get('/catalogue', requirePerm('roles.view', 'school'), (c) =>
  c.json({
    modules: MODULES,
    permissions: ALL_PERMISSIONS,
    scopes: SCOPES.filter((s) => s !== 'platform'),
    builtinRoles: Object.entries(ROLE_DEFS).map(([key, d]) => ({
      key,
      label: d.label,
      mfa: d.mfa,
    })),
  }),
);

rbacRoutes.get('/roles', requirePerm('roles.view', 'school'), async (c) => {
  const rows = await withTenant(
    c.get('deps').db,
    tenantCtx(c),
    (tx) => tx.select().from(schema.role).orderBy(schema.role.name),
    { readOnly: true },
  );
  return c.json({ items: rows });
});

/** Create a custom role, optionally cloned from a built-in or existing role. */
rbacRoutes.post('/roles', requirePerm('roles.manage', 'school'), async (c) => {
  const body = z
    .object({
      key: z.string().regex(/^[a-z][a-z0-9_]{2,40}$/),
      name: z.string().min(2).max(80),
      cloneFrom: z.string().optional(),
      grants: z.array(grantSchema).optional(),
      requiresMfa: z.boolean().default(false),
    })
    .parse(await c.req.json());
  const row = await withTenant(c.get('deps').db, tenantCtx(c), async (tx) => {
    const exists = await tx
      .select({ id: schema.role.id })
      .from(schema.role)
      .where(eq(schema.role.key, body.key))
      .limit(1);
    if (exists.length) throw conflict('A role with this key exists');
    let grants: { perm: string; scope: string }[] = body.grants ?? [];
    let baseRole: string | null = null;
    if (body.cloneFrom) {
      const src = (
        await tx.select().from(schema.role).where(eq(schema.role.key, body.cloneFrom)).limit(1)
      )[0];
      if (!src) throw notFound('Source role');
      grants = grants.length ? grants : src.grants;
      baseRole = src.baseRole ?? src.key;
    }
    if (grants.some((g) => g.scope === 'platform')) throw forbidden('platform scope is reserved');
    const [r] = await tx
      .insert(schema.role)
      .values({
        id: newId(),
        schoolId: tenantCtx(c).schoolId,
        key: body.key,
        name: body.name,
        isSystem: false,
        baseRole,
        grants,
        requiresMfa: body.requiresMfa,
      })
      .returning();
    await audit(tx, c, { action: 'create', entity: 'role', entityId: r!.id, after: r });
    return r;
  });
  return c.json(row, 201);
});

rbacRoutes.patch('/roles/:id', requirePerm('roles.manage', 'school'), async (c) => {
  const body = z
    .object({
      name: z.string().min(2).max(80).optional(),
      grants: z.array(grantSchema).optional(),
      requiresMfa: z.boolean().optional(),
    })
    .parse(await c.req.json());
  const row = await withTenant(c.get('deps').db, tenantCtx(c), async (tx) => {
    const existing = (
      await tx
        .select()
        .from(schema.role)
        .where(eq(schema.role.id, c.req.param('id')))
        .for('update')
        .limit(1)
    )[0];
    if (!existing) throw notFound('Role');
    if (existing.isSystem && body.grants)
      throw badRequest('System roles are read-only; clone them to customise');
    const [r] = await tx
      .update(schema.role)
      .set({ ...body, updatedAt: c.get('deps').now() })
      .where(eq(schema.role.id, existing.id))
      .returning();
    await audit(tx, c, {
      action: 'update',
      entity: 'role',
      entityId: existing.id,
      before: existing,
      after: r,
    });
    return r;
  });
  await bumpPerms(c);
  return c.json(row);
});

/** Replace a member's roles. */
rbacRoutes.put('/members/:membershipId/roles', requirePerm('users.update', 'school'), async (c) => {
  const body = z.object({ roleIds: z.array(z.uuid()).max(10) }).parse(await c.req.json());
  const membershipId = c.req.param('membershipId');
  await withTenant(c.get('deps').db, tenantCtx(c), async (tx) => {
    const before = await tx
      .select()
      .from(schema.membershipRole)
      .where(eq(schema.membershipRole.membershipId, membershipId));
    await tx
      .delete(schema.membershipRole)
      .where(eq(schema.membershipRole.membershipId, membershipId));
    if (body.roleIds.length) {
      await tx
        .insert(schema.membershipRole)
        .values(
          body.roleIds.map((roleId) => ({ schoolId: tenantCtx(c).schoolId, membershipId, roleId })),
        );
    }
    await audit(tx, c, {
      action: 'assign_roles',
      entity: 'membership',
      entityId: membershipId,
      before,
      after: body.roleIds,
    });
  });
  await bumpPerms(c);
  return c.json({ ok: true });
});

rbacRoutes.put(
  '/members/:membershipId/overrides',
  requirePerm('roles.manage', 'school'),
  async (c) => {
    const body = z
      .object({
        overrides: z
          .array(
            grantSchema.extend({
              effect: z.enum(['grant', 'deny']),
              reason: z.string().max(200).optional(),
            }),
          )
          .max(100),
      })
      .parse(await c.req.json());
    const membershipId = c.req.param('membershipId');
    await withTenant(c.get('deps').db, tenantCtx(c), async (tx) => {
      await tx
        .delete(schema.permissionOverride)
        .where(and(eq(schema.permissionOverride.membershipId, membershipId)));
      if (body.overrides.length) {
        await tx.insert(schema.permissionOverride).values(
          body.overrides.map((o) => ({
            schoolId: tenantCtx(c).schoolId,
            membershipId,
            perm: o.perm,
            scope: o.scope,
            effect: o.effect,
            reason: o.reason ?? null,
          })),
        );
      }
      await audit(tx, c, {
        action: 'set_overrides',
        entity: 'membership',
        entityId: membershipId,
        after: body.overrides,
      });
    });
    await bumpPerms(c);
    return c.json({ ok: true });
  },
);
