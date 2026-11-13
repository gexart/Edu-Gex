import { describe, it, expect } from 'vitest';
import { Hono } from 'hono';
import { requireAuth, requirePermission, requireSuperAdmin } from './auth.ts';
import type { SessionData } from '@edugex/shared';

describe('Auth & RBAC Middleware', () => {
  function createTestApp() {
    const app = new Hono<{
      Variables: {
        session?: SessionData;
        schoolId?: string;
        userId?: string;
        role?: string;
      };
    }>();

    // Mock setting session
    app.use('/test/*', async (c, next) => {
      const mockRole = c.req.header('x-test-role');
      const mustChange = c.req.header('x-must-change') === 'true';

      if (mockRole) {
        c.set('session', {
          sessionId: 'test_sess_123',
          userId: 'usr_test_1',
          email: 'test@school.edu',
          name: 'Test User',
          role: mockRole,
          schoolId: 'school_1',
          mustChangePassword: mustChange,
          createdAt: Date.now(),
          expiresAt: Date.now() + 86400000,
        });
        c.set('schoolId', 'school_1');
        c.set('userId', 'usr_test_1');
        c.set('role', mockRole);
      }
      await next();
    });

    app.get('/test/protected', requireAuth(), (c) => c.json({ ok: true }));
    app.get('/test/students-read', requireAuth(), requirePermission('students', 'read'), (c) => c.json({ ok: true }));
    app.delete('/test/students-delete', requireAuth(), requirePermission('students', 'delete'), (c) => c.json({ ok: true }));
    app.post('/test/impersonate', requireAuth(), requireSuperAdmin(), (c) => c.json({ ok: true }));

    return app;
  }

  it('rejects unauthenticated requests with 401 Unauthorized', async () => {
    const app = createTestApp();
    const res = await app.request('/test/protected');
    expect(res.status).toBe(401);
    const body = (await res.json()) as { title: string };
    expect(body.title).toBe('Unauthorized');
  });

  it('allows authenticated users to access general protected endpoints', async () => {
    const app = createTestApp();
    const res = await app.request('/test/protected', {
      headers: { 'x-test-role': 'teacher' },
    });
    expect(res.status).toBe(200);
    const body = (await res.json()) as { ok: boolean };
    expect(body.ok).toBe(true);
  });

  it('blocks users with mustChangePassword flag with 403 PASSWORD_CHANGE_REQUIRED', async () => {
    const app = createTestApp();
    const res = await app.request('/test/protected', {
      headers: {
        'x-test-role': 'teacher',
        'x-must-change': 'true',
      },
    });
    expect(res.status).toBe(403);
    const body = (await res.json()) as { code: string };
    expect(body.code).toBe('PASSWORD_CHANGE_REQUIRED');
  });

  it('allows teacher to read students, but blocks deletion with 403 Forbidden', async () => {
    const app = createTestApp();

    const readRes = await app.request('/test/students-read', {
      headers: { 'x-test-role': 'teacher' },
    });
    expect(readRes.status).toBe(200);

    const deleteRes = await app.request('/test/students-delete', {
      method: 'DELETE',
      headers: { 'x-test-role': 'teacher' },
    });
    expect(deleteRes.status).toBe(403);
    const body = (await deleteRes.json()) as { title: string };
    expect(body.title).toBe('Forbidden');
  });

  it('allows principal to delete students', async () => {
    const app = createTestApp();
    const res = await app.request('/test/students-delete', {
      method: 'DELETE',
      headers: { 'x-test-role': 'principal' },
    });
    expect(res.status).toBe(200);
  });

  it('only allows super_admin to access impersonation endpoints', async () => {
    const app = createTestApp();

    const principalRes = await app.request('/test/impersonate', {
      method: 'POST',
      headers: { 'x-test-role': 'principal' },
    });
    expect(principalRes.status).toBe(403);

    const superAdminRes = await app.request('/test/impersonate', {
      method: 'POST',
      headers: { 'x-test-role': 'super_admin' },
    });
    expect(superAdminRes.status).toBe(200);
  });
});