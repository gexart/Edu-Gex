import { describe, it, expect } from 'vitest';
import { Hono } from 'hono';
import { requireAuth, requirePermission, requireSuperAdmin } from './auth.ts';
import { SYSTEM_ROLES, type SystemRole } from '@edugex/shared';
import type { SessionData } from '@edugex/shared';

describe('Audit Prompt 0: Comprehensive RBAC Matrix & Multi-Tenant Isolation', () => {
  function createTestHono() {
    const app = new Hono<{
      Variables: {
        session?: SessionData;
        schoolId?: string;
        userId?: string;
        role?: string;
      };
    }>();

    app.use('/api/*', async (c, next) => {
      const mockRole = c.req.header('x-test-role');
      const schoolId = c.req.header('x-test-school') || 'school_alpha';

      if (mockRole) {
        c.set('session', {
          sessionId: `sess_${mockRole}`,
          userId: `usr_${mockRole}`,
          email: `${mockRole}@edugex.local`,
          name: `Test ${mockRole}`,
          role: mockRole,
          schoolId,
          createdAt: Date.now(),
          expiresAt: Date.now() + 86400000,
        });
        c.set('schoolId', schoolId);
        c.set('userId', `usr_${mockRole}`);
        c.set('role', mockRole);
      }
      await next();
    });

    // 1. Super Admin Only Route
    app.get('/api/super-admin/schools', requireAuth(), requireSuperAdmin(), (c) =>
      c.json({ ok: true, data: ['school_alpha', 'school_beta'] })
    );

    // 2. Accounts Routes
    app.get('/api/accounts/chart', requireAuth(), requirePermission('accounts', 'read'), (c) =>
      c.json({ ok: true, tenant: c.get('schoolId') })
    );
    app.post('/api/accounts/chart', requireAuth(), requirePermission('accounts', 'create'), (c) =>
      c.json({ ok: true })
    );
    app.get('/api/accounts/trial-balance', requireAuth(), requirePermission('accounts', 'read'), (c) =>
      c.json({ ok: true })
    );

    // 3. Payroll Routes
    app.get('/api/payroll/runs', requireAuth(), requirePermission('payroll', 'read'), (c) =>
      c.json({ ok: true, tenant: c.get('schoolId') })
    );
    app.post('/api/payroll/runs', requireAuth(), requirePermission('payroll', 'create'), (c) =>
      c.json({ ok: true })
    );
    app.get('/api/payroll/bank-advice', requireAuth(), requirePermission('payroll', 'export'), (c) =>
      c.json({ ok: true })
    );

    // 4. Facilities Routes
    app.get('/api/facilities/transport/routes', requireAuth(), requirePermission('facilities', 'read'), (c) =>
      c.json({ ok: true, tenant: c.get('schoolId') })
    );
    app.post('/api/facilities/transport/routes', requireAuth(), requirePermission('facilities', 'create'), (c) =>
      c.json({ ok: true })
    );

    // 5. Inventory Routes
    app.get('/api/inventory/items', requireAuth(), requirePermission('inventory', 'read'), (c) =>
      c.json({ ok: true, tenant: c.get('schoolId') })
    );
    app.post('/api/inventory/items', requireAuth(), requirePermission('inventory', 'create'), (c) =>
      c.json({ ok: true })
    );

    // 6. Analytics Routes
    app.get('/api/analytics/executive', requireAuth(), requirePermission('analytics', 'read'), (c) =>
      c.json({ ok: true, tenant: c.get('schoolId') })
    );

    // 7. Fees Routes
    app.get('/api/fees/heads', requireAuth(), requirePermission('fees', 'read'), (c) =>
      c.json({ ok: true, tenant: c.get('schoolId') })
    );
    app.post('/api/fees/collect', requireAuth(), requirePermission('fees', 'create'), (c) =>
      c.json({ ok: true })
    );

    // 8. Dashboards with Role Guards
    app.get('/api/dashboards/principal', requireAuth(), (c) => {
      const role = c.get('role');
      if (!['super_admin', 'principal', 'vice_principal'].includes(role || '')) {
        return c.json({ error: 'Forbidden' }, 403);
      }
      return c.json({ ok: true, dashboard: 'principal', tenant: c.get('schoolId') });
    });

    app.get('/api/dashboards/accounts-officer', requireAuth(), (c) => {
      const role = c.get('role');
      if (!['super_admin', 'principal', 'accounts_officer'].includes(role || '')) {
        return c.json({ error: 'Forbidden' }, 403);
      }
      return c.json({ ok: true, dashboard: 'accounts_officer' });
    });

    app.get('/api/dashboards/parent', requireAuth(), (c) => {
      const role = c.get('role');
      if (!['super_admin', 'parent'].includes(role || '')) {
        return c.json({ error: 'Forbidden' }, 403);
      }
      return c.json({ ok: true, dashboard: 'parent' });
    });

    app.get('/api/dashboards/student', requireAuth(), (c) => {
      const role = c.get('role');
      if (!['super_admin', 'student'].includes(role || '')) {
        return c.json({ error: 'Forbidden' }, 403);
      }
      return c.json({ ok: true, dashboard: 'student' });
    });

    return app;
  }

  const app = createTestHono();

  // Test 1: Unauthenticated request must return 401
  it('blocks unauthenticated requests with 401 across endpoints', async () => {
    const endpoints = [
      '/api/super-admin/schools',
      '/api/accounts/chart',
      '/api/payroll/runs',
      '/api/facilities/transport/routes',
      '/api/inventory/items',
      '/api/analytics/executive',
      '/api/fees/heads',
      '/api/dashboards/principal',
    ];

    for (const ep of endpoints) {
      const res = await app.request(ep);
      expect(res.status).toBe(401);
    }
  });

  // Test 2: Super Admin role check
  it('allows ONLY super_admin to access platform super-admin routes', async () => {
    for (const role of SYSTEM_ROLES) {
      const res = await app.request('/api/super-admin/schools', {
        headers: { 'x-test-role': role },
      });
      if (role === 'super_admin') {
        expect(res.status).toBe(200);
      } else {
        expect(res.status).toBe(403);
      }
    }
  });

  // Test 3: Accounts Module Matrix
  it('enforces accounts read and create permissions across roles', async () => {
    const allowedReadRoles: SystemRole[] = ['super_admin', 'principal', 'accounts_officer'];
    const allowedCreateRoles: SystemRole[] = ['super_admin', 'principal', 'accounts_officer'];

    for (const role of SYSTEM_ROLES) {
      const readRes = await app.request('/api/accounts/chart', {
        headers: { 'x-test-role': role },
      });
      if (allowedReadRoles.includes(role)) {
        expect(readRes.status).toBe(200);
      } else {
        expect(readRes.status).toBe(403);
      }

      const createRes = await app.request('/api/accounts/chart', {
        method: 'POST',
        headers: { 'x-test-role': role },
      });
      if (allowedCreateRoles.includes(role)) {
        expect(createRes.status).toBe(200);
      } else {
        expect(createRes.status).toBe(403);
      }
    }
  });

  // Test 4: Payroll Module Matrix
  it('enforces payroll permissions: teachers can read payslips, but only accounts/principal can create runs or export bank advice', async () => {
    const allowedReadRoles: SystemRole[] = [
      'super_admin',
      'principal',
      'accounts_officer',
      'teacher',
      'class_teacher',
    ];
    const allowedCreateRoles: SystemRole[] = ['super_admin', 'principal', 'accounts_officer'];
    const allowedExportRoles: SystemRole[] = ['super_admin', 'principal', 'accounts_officer'];

    for (const role of SYSTEM_ROLES) {
      const readRes = await app.request('/api/payroll/runs', {
        headers: { 'x-test-role': role },
      });
      if (allowedReadRoles.includes(role)) {
        expect(readRes.status).toBe(200);
      } else {
        expect(readRes.status).toBe(403);
      }

      const createRes = await app.request('/api/payroll/runs', {
        method: 'POST',
        headers: { 'x-test-role': role },
      });
      if (allowedCreateRoles.includes(role)) {
        expect(createRes.status).toBe(200);
      } else {
        expect(createRes.status).toBe(403);
      }

      const exportRes = await app.request('/api/payroll/bank-advice', {
        headers: { 'x-test-role': role },
      });
      if (allowedExportRoles.includes(role)) {
        expect(exportRes.status).toBe(200);
      } else {
        expect(exportRes.status).toBe(403);
      }
    }
  });

  // Test 5: Analytics Executive Dashboard Matrix
  it('enforces analytics read only for executives (principal, vice_principal, accounts_officer, super_admin)', async () => {
    const allowedRoles: SystemRole[] = ['super_admin', 'principal', 'vice_principal', 'accounts_officer'];

    for (const role of SYSTEM_ROLES) {
      const res = await app.request('/api/analytics/executive', {
        headers: { 'x-test-role': role },
      });
      if (allowedRoles.includes(role)) {
        expect(res.status).toBe(200);
      } else {
        expect(res.status).toBe(403);
      }
    }
  });

  // Test 6: Role Dashboards Guards
  it('protects role-specific dashboard views from cross-role access', async () => {
    // Principal dashboard: only principal, vice_principal, super_admin
    const studentRes = await app.request('/api/dashboards/principal', {
      headers: { 'x-test-role': 'student' },
    });
    expect(studentRes.status).toBe(403);

    const parentRes = await app.request('/api/dashboards/principal', {
      headers: { 'x-test-role': 'parent' },
    });
    expect(parentRes.status).toBe(403);

    const principalRes = await app.request('/api/dashboards/principal', {
      headers: { 'x-test-role': 'principal' },
    });
    expect(principalRes.status).toBe(200);

    // Parent dashboard: only parent, super_admin
    const teacherOnParent = await app.request('/api/dashboards/parent', {
      headers: { 'x-test-role': 'teacher' },
    });
    expect(teacherOnParent.status).toBe(403);

    const parentOnParent = await app.request('/api/dashboards/parent', {
      headers: { 'x-test-role': 'parent' },
    });
    expect(parentOnParent.status).toBe(200);

    // Student dashboard: only student, super_admin
    const staffOnStudent = await app.request('/api/dashboards/student', {
      headers: { 'x-test-role': 'office_staff' },
    });
    expect(staffOnStudent.status).toBe(403);

    const studentOnStudent = await app.request('/api/dashboards/student', {
      headers: { 'x-test-role': 'student' },
    });
    expect(studentOnStudent.status).toBe(200);
  });

  // Test 7: Multi-Tenant Tenant Isolation
  it('strictly scopes tenant context to session schoolId without cross-tenant bleed', async () => {
    const resA = await app.request('/api/accounts/chart', {
      headers: {
        'x-test-role': 'accounts_officer',
        'x-test-school': 'sch_delhi_public',
      },
    });
    expect(resA.status).toBe(200);
    const bodyA = (await resA.json()) as { tenant: string };
    expect(bodyA.tenant).toBe('sch_delhi_public');

    const resB = await app.request('/api/accounts/chart', {
      headers: {
        'x-test-role': 'accounts_officer',
        'x-test-school': 'sch_heritage_academy',
      },
    });
    expect(resB.status).toBe(200);
    const bodyB = (await resB.json()) as { tenant: string };
    expect(bodyB.tenant).toBe('sch_heritage_academy');
    expect(bodyA.tenant).not.toBe(bodyB.tenant);
  });
});
