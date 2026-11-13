import { describe, it, expect } from 'vitest';
import { Hono } from 'hono';
import { requireAuth, requirePermission } from './auth.ts';
import type { SessionData } from '@edugex/shared';

describe('Phase 2 Multi-Tenant RBAC & Isolation Rules', () => {
  function createPhase2TestApp() {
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
          sessionId: 'sess_phase2_1',
          userId: 'usr_p2_1',
          email: `${mockRole}@test.edu.in`,
          name: `Test ${mockRole}`,
          role: mockRole,
          schoolId,
          createdAt: Date.now(),
          expiresAt: Date.now() + 86400000,
        });
        c.set('schoolId', schoolId);
        c.set('userId', 'usr_p2_1');
        c.set('role', mockRole);
      }
      await next();
    });

    // Attendance endpoints
    app.get('/api/attendance/daily', requireAuth(), requirePermission('attendance', 'read'), (c) =>
      c.json({ ok: true, schoolId: c.get('schoolId') })
    );
    app.post('/api/attendance/daily', requireAuth(), requirePermission('attendance', 'update'), (c) =>
      c.json({ ok: true })
    );

    // Timetable endpoints
    app.get('/api/timetable/grid', requireAuth(), requirePermission('timetable', 'read'), (c) =>
      c.json({ ok: true })
    );
    app.post('/api/timetable/entry', requireAuth(), requirePermission('timetable', 'update'), (c) =>
      c.json({ ok: true })
    );

    // Exams endpoints
    app.get('/api/exams/marks', requireAuth(), requirePermission('exams', 'read'), (c) =>
      c.json({ ok: true })
    );
    app.post('/api/exams/marks', requireAuth(), requirePermission('exams', 'update'), (c) =>
      c.json({ ok: true })
    );
    app.delete('/api/exams/structure', requireAuth(), requirePermission('exams', 'delete'), (c) =>
      c.json({ ok: true })
    );

    // Comms endpoints
    app.get('/api/comms/notices', requireAuth(), requirePermission('comms', 'read'), (c) =>
      c.json({ ok: true })
    );
    app.post('/api/comms/notices', requireAuth(), requirePermission('comms', 'create'), (c) =>
      c.json({ ok: true })
    );

    return app;
  }

  it('allows teachers to read and mark attendance, but forbids parents from updating attendance', async () => {
    const app = createPhase2TestApp();

    // Teacher can mark attendance
    const teacherRes = await app.request('/api/attendance/daily', {
      method: 'POST',
      headers: { 'x-test-role': 'teacher' },
    });
    expect(teacherRes.status).toBe(200);

    // Parent cannot mark attendance (forbidden 403)
    const parentRes = await app.request('/api/attendance/daily', {
      method: 'POST',
      headers: { 'x-test-role': 'parent' },
    });
    expect(parentRes.status).toBe(403);
  });

  it('allows students and parents to read notices and timetables, but forbids them from creating notices', async () => {
    const app = createPhase2TestApp();

    // Student can read timetable
    const studentRead = await app.request('/api/timetable/grid', {
      headers: { 'x-test-role': 'student' },
    });
    expect(studentRead.status).toBe(200);

    // Student cannot create notices
    const studentCreateNotice = await app.request('/api/comms/notices', {
      method: 'POST',
      headers: { 'x-test-role': 'student' },
    });
    expect(studentCreateNotice.status).toBe(403);

    // Teacher can create notices
    const teacherCreateNotice = await app.request('/api/comms/notices', {
      method: 'POST',
      headers: { 'x-test-role': 'teacher' },
    });
    expect(teacherCreateNotice.status).toBe(200);
  });

  it('permits teachers to enter exam marks, but forbids them from deleting exam structures', async () => {
    const app = createPhase2TestApp();

    // Teacher can enter marks
    const teacherMarks = await app.request('/api/exams/marks', {
      method: 'POST',
      headers: { 'x-test-role': 'teacher' },
    });
    expect(teacherMarks.status).toBe(200);

    // Teacher cannot delete exam structure
    const teacherDelete = await app.request('/api/exams/structure', {
      method: 'DELETE',
      headers: { 'x-test-role': 'teacher' },
    });
    expect(teacherDelete.status).toBe(403);

    // Principal can delete exam structure
    const principalDelete = await app.request('/api/exams/structure', {
      method: 'DELETE',
      headers: { 'x-test-role': 'principal' },
    });
    expect(principalDelete.status).toBe(200);
  });
});

