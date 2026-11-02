import { classifyHost } from '@edugex/config';
import {
  can,
  isPermission,
  isRoleKey,
  mergeGrants,
  type Grant,
  type Permission,
  type RoleKey,
  type Scope,
} from '@edugex/core';
import { schema, withPlatform, withTenant, type TenantTx } from '@edugex/db';
import { and, eq, isNull } from 'drizzle-orm';
import type { Context, MiddlewareHandler } from 'hono';
import { createMiddleware } from 'hono/factory';
import { cached, scopes } from '../lib/cache';
import { forbidden, notFound, unauthorized } from '../lib/errors';
import type { AppEnv, Member, Tenant } from '../types';

const SYSTEM_ACTOR = { userId: 'system:tenant-resolver', reason: 'resolve tenant by host' };

async function tenantBySlug(c: Context<AppEnv>, slug: string): Promise<Tenant | null> {
  const deps = c.get('deps');
  return cached(deps.kv, scopes.tenantBySlug(slug), 't', async () => {
    const row = await withPlatform(
      deps.db,
      SYSTEM_ACTOR,
      async (tx) =>
        (await tx.select().from(schema.school).where(eq(schema.school.slug, slug)).limit(1))[0],
      { readOnly: true },
    );
    return row ? toTenant(row) : null;
  });
}

async function tenantById(c: Context<AppEnv>, schoolId: string): Promise<Tenant | null> {
  const deps = c.get('deps');
  const row = await withTenant(
    deps.db,
    { schoolId },
    async (tx) => (await tx.select().from(schema.school).limit(1))[0],
    { readOnly: true },
  );
  return row ? toTenant(row) : null;
}

function toTenant(r: typeof schema.school.$inferSelect): Tenant {
  return {
    schoolId: r.id,
    slug: r.slug,
    name: r.name,
    timezone: r.timezone,
    status: r.status,
    modules: r.modules,
    branding: r.branding,
  };
}

/** Resolve the tenant from the host (school portal) or session/header (app., local dev). */
export const resolveTenant = createMiddleware<AppEnv>(async (c, next) => {
  const deps = c.get('deps');
  const host = classifyHost(c.req.header('host') ?? new URL(c.req.url).host, deps.domain);
  let tenant: Tenant | null = null;
  if (host.kind === 'school') {
    tenant = await tenantBySlug(c, host.slug);
    if (!tenant) throw notFound('School');
  } else if (host.kind === 'app' || host.kind === 'local' || host.kind === 'api') {
    const slug =
      c.req.header('x-school') ?? (host.kind === 'local' ? deps.devSchoolSlug : undefined);
    if (slug) tenant = await tenantBySlug(c, slug);
  }
  if (tenant && tenant.status !== 'active') throw forbidden('This school account is suspended');
  c.set('tenant', tenant);
  await next();
});

/** Read the Better Auth session (if any). Never throws; guards decide. */
export const loadSession = createMiddleware<AppEnv>(async (c, next) => {
  const deps = c.get('deps');
  c.set('userId', null);
  c.set('sessionId', null);
  c.set('impersonatedBy', null);
  c.set('isPlatformAdmin', false);
  c.set('member', null);
  const s = await deps.auth.api.getSession({ headers: c.req.raw.headers });
  if (s) {
    c.set('userId', s.user.id);
    c.set('sessionId', s.session.id);
    const sess = s.session as typeof s.session & {
      activeSchoolId?: string | null;
      impersonatedBy?: string | null;
    };
    c.set('impersonatedBy', sess.impersonatedBy ?? null);
    c.set('isPlatformAdmin', Boolean((s.user as { isPlatformAdmin?: boolean }).isPlatformAdmin));
    if (!c.get('tenant') && sess.activeSchoolId)
      c.set('tenant', await tenantById(c, sess.activeSchoolId));
    const tenant = c.get('tenant');
    if (tenant) {
      c.set(
        'member',
        await loadMember(
          c,
          tenant.schoolId,
          s.user.id,
          Boolean((s.user as { twoFactorEnabled?: boolean }).twoFactorEnabled),
        ),
      );
    }
  }
  await next();
});

/** Modules contribute scope data (sections taught, children) without coupling this file to them. */
export type ScopeLoader = (
  tx: TenantTx,
  m: { membershipId: string; guardianId: string | null; staffId: string | null },
) => Promise<{ sectionIds?: string[]; childStudentIds?: string[] }>;
const scopeLoaders: ScopeLoader[] = [
  async (tx, m) => ({
    sectionIds: (
      await tx
        .select({ id: schema.section.id })
        .from(schema.section)
        .where(
          and(
            eq(schema.section.classTeacherMembershipId, m.membershipId),
            isNull(schema.section.deletedAt),
          ),
        )
    ).map((r) => r.id),
  }),
];
export const registerScopeLoader = (l: ScopeLoader) => scopeLoaders.push(l);

type CachedMember = Omit<Member, 'mfaEnabled' | 'impersonatedBy'>;

export async function loadMember(
  c: Context<AppEnv>,
  schoolId: string,
  userId: string,
  mfaEnabled: boolean,
): Promise<Member | null> {
  const deps = c.get('deps');
  const m: CachedMember | null = await cached(
    deps.kv,
    scopes.perms(schoolId),
    `m:${userId}`,
    () =>
      withTenant(
        deps.db,
        { schoolId },
        async (tx) => {
          const mem = (
            await tx
              .select()
              .from(schema.membership)
              .where(
                and(eq(schema.membership.userId, userId), eq(schema.membership.status, 'active')),
              )
              .limit(1)
          )[0];
          if (!mem) return null;
          const roles = await tx
            .select({
              key: schema.role.key,
              grants: schema.role.grants,
              baseRole: schema.role.baseRole,
              mfa: schema.role.requiresMfa,
            })
            .from(schema.membershipRole)
            .innerJoin(schema.role, eq(schema.role.id, schema.membershipRole.roleId))
            .where(eq(schema.membershipRole.membershipId, mem.id));
          const overrides = await tx
            .select()
            .from(schema.permissionOverride)
            .where(eq(schema.permissionOverride.membershipId, mem.id));
          const grants: Grant[] = [];
          for (const r of roles)
            for (const g of r.grants)
              if (isPermission(g.perm)) grants.push({ perm: g.perm, scope: g.scope as Scope });
          for (const o of overrides)
            if (o.effect === 'grant' && isPermission(o.perm))
              grants.push({ perm: o.perm, scope: o.scope as Scope });
          const denies = overrides
            .filter((o) => o.effect === 'deny' && isPermission(o.perm))
            .map((o) => o.perm as Permission);
          const scopeData = { sectionIds: new Set<string>(), childStudentIds: new Set<string>() };
          for (const l of scopeLoaders) {
            const r = await l(tx, {
              membershipId: mem.id,
              guardianId: mem.guardianId,
              staffId: mem.staffId,
            });
            r.sectionIds?.forEach((x) => scopeData.sectionIds.add(x));
            r.childStudentIds?.forEach((x) => scopeData.childStudentIds.add(x));
          }
          const builtin = roles.map((r) => r.baseRole ?? r.key).filter(isRoleKey) as RoleKey[];
          return {
            schoolId,
            userId,
            membershipId: mem.id,
            displayName: mem.displayName,
            roles: [...new Set(builtin)],
            customRoleKeys: roles.map((r) => r.key),
            perms: mergeGrants(grants, denies),
            sectionIds: [...scopeData.sectionIds],
            childStudentIds: [...scopeData.childStudentIds],
            studentId: mem.studentId,
            staffId: mem.staffId,
            requiresMfa: roles.some((r) => r.mfa),
          } satisfies CachedMember;
        },
        { readOnly: true },
      ),
    { ttl: 300 },
  );
  return m ? { ...m, mfaEnabled, impersonatedBy: c.get('impersonatedBy') } : null;
}

/** Require a signed-in member of the current school. Enforces MFA for privileged roles. */
export const requireMember: MiddlewareHandler<AppEnv> = createMiddleware<AppEnv>(
  async (c, next) => {
    if (!c.get('userId')) throw unauthorized();
    const m = c.get('member');
    if (!m) throw forbidden('You are not a member of this school');
    const path = new URL(c.req.url).pathname;
    if (m.requiresMfa && !m.mfaEnabled && !path.startsWith('/api/me') && c.get('deps').enforceMfa) {
      throw forbidden('Two-factor authentication must be enabled for your role');
    }
    await next();
  },
);

/** Route guard: the member must hold `perm` with at least `minScope`. */
export const requirePerm = (perm: Permission, minScope: Scope = 'self') =>
  createMiddleware<AppEnv>(async (c, next) => {
    const m = c.get('member');
    if (!m) throw unauthorized();
    if (!can(m.perms, perm, minScope)) throw forbidden();
    await next();
  });

export function memberOf(c: Context<AppEnv>): Member {
  const m = c.get('member');
  if (!m) throw unauthorized();
  return m;
}

export const tenantCtx = (c: Context<AppEnv>) => {
  const m = memberOf(c);
  return {
    schoolId: m.schoolId,
    userId: m.userId,
    membershipId: m.membershipId,
    requestId: c.get('requestId'),
  };
};

/** Widest scope the member holds for `perm`, or throw 403. */
export function scopeFor(c: Context<AppEnv>, perm: Permission): Scope {
  const s = memberOf(c).perms[perm];
  if (!s) throw forbidden();
  return s;
}
