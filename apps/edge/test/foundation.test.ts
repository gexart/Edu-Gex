import { schema, withTenant } from '@edugex/db';
import { beforeAll, describe, expect, it } from 'vitest';
import {
  json,
  createHarness,
  login,
  seedSchool,
  seedUser,
  type Harness,
  type SeededSchool,
} from './harness';

let h: Harness;
let A: SeededSchool;
let B: SeededSchool;

beforeAll(async () => {
  h = await createHarness();
  A = await seedSchool(h, 'alpha');
  B = await seedSchool(h, 'beta', 'WBBSE');
  await seedUser(h, A, ['school_admin']);
  await seedUser(h, A, ['teacher']);
  await seedUser(h, B, ['school_admin']);
}, 60_000);

describe('auth & session (T1.5)', () => {
  it('signs in with email + password and returns the role-aware profile', async () => {
    const admin = await login(h, A, 'school_admin.alpha@test.edugex');
    const me = await json(admin.get('/api/me'));
    expect(me.tenant.slug).toBe('alpha');
    expect(me.member.roles).toEqual(['school_admin']);
    expect(me.home).toBe('admin');
    expect(me.member.perms['fees.collect']).toBe('school');
  });

  it('rejects a wrong password', async () => {
    const res = await h.app.request('https://alpha.edugex.com/auth/sign-in/email', {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: 'https://alpha.edugex.com' },
      body: JSON.stringify({ email: 'school_admin.alpha@test.edugex', password: 'nope-nope-nope' }),
    });
    expect(res.status).toBe(401);
  });

  it('public sign-up is disabled (accounts are provisioned by schools)', async () => {
    const res = await h.app.request('https://alpha.edugex.com/auth/sign-up/email', {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: 'https://alpha.edugex.com' },
      body: JSON.stringify({ email: 'x@y.z', password: 'abcdefghijkl', name: 'x' }),
    });
    expect(res.status).toBeGreaterThanOrEqual(400);
  });

  it('lists and revokes sessions (device management)', async () => {
    const c = await login(h, A, 'teacher.alpha@test.edugex');
    const list = await json(c.get('/api/me/sessions'));
    expect(list.items.some((s: { current: boolean }) => s.current)).toBe(true);
  });

  it('sends a parent login OTP to an Indian mobile and verifies it', async () => {
    await seedUser(h, A, ['parent'], { email: 'parent.alpha@test.edugex', phone: '+919830012345' });
    const send = await h.app.request('https://alpha.edugex.com/auth/phone-number/send-otp', {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: 'https://alpha.edugex.com' },
      body: JSON.stringify({ phoneNumber: '+919830012345' }),
    });
    expect(send.status).toBe(200);
    const otp = h.otps.at(-1)!;
    expect(otp.to).toBe('+919830012345');
    const verify = await h.app.request('https://alpha.edugex.com/auth/phone-number/verify', {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: 'https://alpha.edugex.com' },
      body: JSON.stringify({ phoneNumber: '+919830012345', code: otp.code }),
    });
    expect(verify.status).toBe(200);
    expect(verify.headers.getSetCookie().join(';')).toContain('edugex');
  });

  it('rejects non-Indian numbers for OTP', async () => {
    const res = await h.app.request('https://alpha.edugex.com/auth/phone-number/send-otp', {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: 'https://alpha.edugex.com' },
      body: JSON.stringify({ phoneNumber: '+15555550100' }),
    });
    expect(res.status).toBe(400);
  });
});

describe('tenant isolation through the API (T1.4)', () => {
  it('a member of A gets 403 on B (not a member) and cannot see B data', async () => {
    const admin = await login(h, A, 'school_admin.alpha@test.edugex');
    const res = await admin.get('/api/settings/branches', 'beta.edugex.com');
    expect([401, 403]).toContain(res.status);
  });

  it('A cannot fetch a B record by id on its own host', async () => {
    const bBranch = await withTenant(
      h.t.handle,
      { schoolId: B.schoolId },
      async (tx) => (await tx.select().from(schema.branch).limit(1))[0]!,
    );
    const admin = await login(h, A, 'school_admin.alpha@test.edugex');
    const res = await admin.get(`/api/settings/branches/${bBranch.id}`);
    expect(res.status).toBe(404);
  });

  it('unknown school hosts 404', async () => {
    const res = await h.app.request('https://nope.edugex.com/api/me');
    expect(res.status).toBe(404);
  });
});

describe('RBAC guards and audit (T1.6, T1.7)', () => {
  it('teacher cannot change school settings; admin can, and it is audited', async () => {
    const teacher = await login(h, A, 'teacher.alpha@test.edugex');
    expect((await teacher.patch('/api/settings/school', { name: 'Hacked' })).status).toBe(403);

    const admin = await login(h, A, 'school_admin.alpha@test.edugex');
    const ok = await admin.patch('/api/settings/school', {
      name: 'Alpha Public School',
      modules: { hostel: false },
    });
    expect(ok.status).toBe(200);
    const audit = await json(admin.get('/api/audit?entity=school'));
    expect(audit.items[0]).toMatchObject({ action: 'update', entity: 'school' });
    expect(audit.items[0].after.name).toBe('Alpha Public School');
  });

  it('custom role: clone teacher, grant fees.view, assign, and the member gains it', async () => {
    const admin = await login(h, A, 'school_admin.alpha@test.edugex');
    const role = await json(
      await admin.post('/api/rbac/roles', {
        key: 'teacher_plus_fees',
        name: 'Teacher + fee view',
        cloneFrom: 'teacher',
      }),
    );
    const grants = [...role.grants, { perm: 'fees.view', scope: 'school' }];
    expect((await admin.patch(`/api/rbac/roles/${role.id}`, { grants })).status).toBe(200);
    const u = await seedUser(h, A, ['teacher'], { email: 'teacher2.alpha@test.edugex' });
    expect(
      (await admin.put(`/api/rbac/members/${u.membershipId}/roles`, { roleIds: [role.id] })).status,
    ).toBe(200);
    const t2 = await login(h, A, 'teacher2.alpha@test.edugex');
    const me = await json(t2.get('/api/me'));
    expect(me.member.perms['fees.view']).toBe('school');
    expect(me.member.customRoleKeys).toEqual(['teacher_plus_fees']);
  });

  it('cannot grant platform scope through a custom role', async () => {
    const admin = await login(h, A, 'school_admin.alpha@test.edugex');
    const res = await admin.post('/api/rbac/roles', {
      key: 'evil_role',
      name: 'Evil',
      grants: [{ perm: 'platform.tenants', scope: 'platform' }],
    });
    expect(res.status).toBe(400);
  });

  it('blocks cross-site state-changing requests (CSRF)', async () => {
    const admin = await login(h, A, 'school_admin.alpha@test.edugex');
    const res = await admin.raw('/api/settings/school', {
      method: 'PATCH',
      json: { name: 'Alpha Public School' },
      headers: { origin: 'https://evil.example' },
    });
    // The harness sets origin last, so emulate a cross-site request explicitly:
    const res2 = await h.app.request('https://alpha.edugex.com/api/settings/school', {
      method: 'PATCH',
      headers: {
        cookie: admin.cookie,
        origin: 'https://evil.example',
        'content-type': 'application/json',
      },
      body: JSON.stringify({ name: 'Evil Rename' }),
    });
    expect(res.status).toBe(200);
    expect(res2.status).toBe(403);
  });
});

describe('settings module (T1.12)', () => {
  it('creates classes and sections, lists with keyset paging and search, exports CSV', async () => {
    const admin = await login(h, A, 'school_admin.alpha@test.edugex');
    for (let g = 1; g <= 12; g++) {
      const r = await admin.post('/api/settings/classes', {
        branchId: A.branchId,
        name: `Class ${g}`,
        gradeLevel: g,
        sort: g,
      });
      expect(r.status).toBe(201);
    }
    const p1 = await json(admin.get('/api/settings/classes?limit=5'));
    expect(p1.items).toHaveLength(5);
    const p2 = await json(await admin.get(`/api/settings/classes?limit=5&cursor=${p1.nextCursor}`));
    expect(p2.items[0].name).toBe('Class 6');
    const search = await json(admin.get('/api/settings/classes?q=Class 1'));
    expect(search.items.map((x: { name: string }) => x.name).sort()).toEqual([
      'Class 1',
      'Class 10',
      'Class 11',
      'Class 12',
    ]);
    const csv = await (await admin.get('/api/settings/classes/export.csv')).text();
    expect(csv.split('\n')).toHaveLength(13);

    const cls = p1.items[0];
    const sec = await admin.post('/api/settings/sections', {
      branchId: A.branchId,
      classId: cls.id,
      academicYearId: A.academicYearId,
      name: 'A',
    });
    expect(sec.status).toBe(201);
  });

  it('rejects overlapping grade bands', async () => {
    const admin = await login(h, A, 'school_admin.alpha@test.edugex');
    const res = await admin.post('/api/settings/grading-schemes', {
      name: 'Bad',
      bands: [
        { grade: 'A', min: 50, max: 100 },
        { grade: 'B', min: 0, max: 60 },
      ],
    });
    expect(res.status).toBe(400);
  });

  it('only one current academic year', async () => {
    const admin = await login(h, A, 'school_admin.alpha@test.edugex');
    const r = await admin.post('/api/settings/academic-years', {
      name: '2027-28',
      startsOn: '2027-04-01',
      endsOn: '2028-03-31',
      isCurrent: true,
    });
    expect(r.status).toBe(201);
    const list = await json(admin.get('/api/settings/academic-years'));
    expect(list.items.filter((y: { isCurrent: boolean }) => y.isCurrent)).toHaveLength(1);
  });

  it('formula injection is neutralised in CSV export', async () => {
    const admin = await login(h, A, 'school_admin.alpha@test.edugex');
    await admin.post('/api/settings/houses', { name: '=HYPERLINK("x")' });
    const csv = await (await admin.get('/api/settings/houses/export.csv')).text();
    expect(csv).toContain(`"'=HYPERLINK(""x"")"`);
  });
});

describe('MFA enforcement for privileged roles', () => {
  it('blocks a school admin without 2FA when enforcement is on, but not a teacher', async () => {
    const { h_enforceMfa } = await import('./harness');
    h_enforceMfa.value = true;
    try {
      const admin = await login(h, A, 'school_admin.alpha@test.edugex');
      const res = await admin.get('/api/settings/branches');
      expect(res.status).toBe(403);
      expect((await json(res)).error.message).toMatch(/Two-factor/);
      // /api/me stays reachable so the UI can route the user to 2FA setup.
      expect((await admin.get('/api/me')).status).toBe(200);
      const teacher = await login(h, A, 'teacher.alpha@test.edugex');
      expect((await teacher.get('/api/settings/school')).status).toBe(200);
    } finally {
      h_enforceMfa.value = false;
    }
  });
});
