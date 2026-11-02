import { schema, withTenant } from '@edugex/db';
import { eq } from 'drizzle-orm';
import { beforeAll, describe, expect, it } from 'vitest';
import {
  createHarness,
  json,
  login,
  seedSchool,
  seedUser,
  type Client,
  type Harness,
  type SeededSchool,
} from './harness';

let h: Harness;
let A: SeededSchool;
let admin: Client;
let classId: string;
let secA: string;
let secB: string;
let subjectId: string;

/** Sign in a phone user through the OTP flow and return a cookie-bound client. */
async function otpLogin(phone: string, slug: string) {
  const base = `https://${slug}.edugex.com`;
  const send = await h.app.request(`${base}/auth/phone-number/send-otp`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: base },
    body: JSON.stringify({ phoneNumber: phone }),
  });
  expect(send.status).toBe(200);
  const code = h.otps.filter((o) => o.to === phone).at(-1)!.code;
  const v = await h.app.request(`${base}/auth/phone-number/verify`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: base },
    body: JSON.stringify({ phoneNumber: phone, code }),
  });
  expect(v.status).toBe(200);
  const cookie = v.headers
    .getSetCookie()
    .map((c) => c.split(';')[0])
    .join('; ');
  return (path: string) => h.app.request(`${base}${path}`, { headers: { cookie, origin: base } });
}

beforeAll(async () => {
  h = await createHarness();
  A = await seedSchool(h, 'people');
  await seedUser(h, A, ['school_admin']);
  admin = await login(h, A, 'school_admin.people@test.edugex');
  classId = (
    await json(
      admin.post('/api/settings/classes', { branchId: A.branchId, name: 'Class 5', gradeLevel: 5 }),
    )
  ).id;
  secA = (
    await json(
      admin.post('/api/settings/sections', {
        branchId: A.branchId,
        classId,
        academicYearId: A.academicYearId,
        name: 'A',
      }),
    )
  ).id;
  secB = (
    await json(
      admin.post('/api/settings/sections', {
        branchId: A.branchId,
        classId,
        academicYearId: A.academicYearId,
        name: 'B',
      }),
    )
  ).id;
  subjectId = (
    await json(admin.post('/api/settings/subjects', { code: 'MATH', name: 'Mathematics' }))
  ).id;
}, 90_000);

const admission = (over: Record<string, unknown> = {}) => ({
  firstName: 'Ananya',
  lastName: 'Sen',
  gender: 'F',
  dob: '2015-05-10',
  admissionDate: '2026-04-05',
  sectionId: secA,
  rollNo: 1,
  aadhaar: '2341 2341 2346',
  guardians: [{ name: 'Rupa Sen', relation: 'mother', phone: '+919830011111', isPrimary: true }],
  ...over,
});

describe('student admission (T2.1)', () => {
  let studentId: string;

  it('admits a student with an auto-numbered admission no and a parent login', async () => {
    const res = await admin.post('/api/students', admission());
    expect(res.status).toBe(201);
    const body = await json(res);
    studentId = body.id;
    expect(body.admissionNo).toBe('ADM/2026-27/00001');
    const detail = await json(admin.get(`/api/students/${studentId}`));
    expect(detail.student.aadhaarMasked).toBe('••••••••2346');
    expect(JSON.stringify(detail)).not.toContain('234123412346');
    expect(detail.guardians[0]).toMatchObject({
      name: 'Rupa Sen',
      relation: 'mother',
      isPrimary: true,
    });
    expect(detail.enrolments[0]).toMatchObject({ sectionName: 'A', rollNo: 1 });
    expect(detail.timeline[0].kind).toBe('admission');
  });

  it('stores Aadhaar encrypted at rest', async () => {
    const row = await withTenant(
      h.t.handle,
      { schoolId: A.schoolId },
      async (tx) =>
        (await tx.select().from(schema.student).where(eq(schema.student.id, studentId)))[0]!,
    );
    expect(row.aadhaarEnc).toMatch(/^v1:/);
    expect(row.aadhaarEnc).not.toContain('2341');
  });

  it('flags a likely duplicate (same name + DOB) unless forced', async () => {
    const dup = await admin.post(
      '/api/students',
      admission({
        aadhaar: undefined,
        guardians: [{ name: 'Amit Roy', relation: 'father', phone: '+919830022222' }],
      }),
    );
    expect(dup.status).toBe(409);
    expect((await json(dup)).error.code).toBe('possible_duplicate');
    const forced = await admin.post(
      '/api/students',
      admission({
        aadhaar: undefined,
        force: true,
        guardians: [{ name: 'Amit Roy', relation: 'father', phone: '+919830022222' }],
      }),
    );
    expect(forced.status).toBe(201);
  });

  it('links siblings to the same guardian by phone', async () => {
    const res = await admin.post(
      '/api/students',
      admission({
        firstName: 'Arjun',
        gender: 'M',
        dob: '2017-02-01',
        aadhaar: undefined,
        sectionId: secB,
      }),
    );
    expect(res.status).toBe(201);
    const guardians = await withTenant(h.t.handle, { schoolId: A.schoolId }, (tx) =>
      tx.select().from(schema.guardian).where(eq(schema.guardian.phone, '+919830011111')),
    );
    expect(guardians).toHaveLength(1);
  });

  it('parent signs in by OTP and sees only their own two children', async () => {
    const get = await otpLogin('+919830011111', 'people');
    const me = await json(get('/api/me'));
    expect(me.member.roles).toEqual(['parent']);
    expect(me.member.childStudentIds).toHaveLength(2);
    const mine = await json(get('/api/students/mine/list'));
    expect(mine.items.map((s: { firstName: string }) => s.firstName).sort()).toEqual([
      'Ananya',
      'Arjun',
    ]);
    const list = await json(get('/api/students'));
    expect(list.items).toHaveLength(2);
    // The forced duplicate belongs to another family:
    const other = list.items.length === 2;
    expect(other).toBe(true);
  });

  it('rejects an invalid Aadhaar', async () => {
    const res = await admin.post(
      '/api/students',
      admission({ firstName: 'Z', aadhaar: '1234 5678 9012' }),
    );
    expect(res.status).toBe(400);
  });
});

describe('teacher section scope and health data', () => {
  it('a teacher sees students only in sections they teach', async () => {
    const staff = await json(
      admin.post('/api/staff', {
        branchId: A.branchId,
        employeeCode: 'T001',
        firstName: 'Sourav',
        lastName: 'Das',
        designation: 'TGT Maths',
        dateOfJoining: '2020-06-01',
        email: 'sourav@people.test',
        login: { roles: ['teacher'], password: 'teacher-password-1' },
      }),
    );
    expect(staff.id).toBeTruthy();
    expect(
      (
        await admin.put('/api/academics/mapping', {
          sectionIds: [secA],
          subjectId,
          staffId: staff.id,
          periodsPerWeek: 6,
        })
      ).status,
    ).toBe(200);
    const res = await h.app.request('https://people.edugex.com/auth/sign-in/email', {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: 'https://people.edugex.com' },
      body: JSON.stringify({ email: 'sourav@people.test', password: 'teacher-password-1' }),
    });
    expect(res.status).toBe(200);
    const cookie = res.headers
      .getSetCookie()
      .map((c) => c.split(';')[0])
      .join('; ');
    const get = (p: string) =>
      h.app.request(`https://people.edugex.com${p}`, { headers: { cookie } });
    const me = await json(get('/api/me'));
    expect(me.member.sectionIds).toEqual([secA]);
    const list = await json(get('/api/students'));
    expect(list.items.length).toBeGreaterThan(0);
    expect(list.items.every((s: { sectionId: string }) => s.sectionId === secA)).toBe(true);
    const arjun = (await json(admin.get('/api/students?q=arjun'))).items[0];
    expect((await get(`/api/students/${arjun.id}`)).status).toBe(404);
  });

  it('medical data is encrypted, hidden from the admin, visible to the counselor', async () => {
    const ananya = (await json(admin.get('/api/students?q=ananya'))).items[0];
    await seedUser(h, A, ['counselor']);
    const counselor = await login(h, A, 'counselor.people@test.edugex');
    expect(
      (
        await counselor.put(`/api/students/${ananya.id}/medical`, {
          allergies: 'Peanuts',
          conditions: 'Asthma',
        })
      ).status,
    ).toBe(200);
    const asAdmin = await json(admin.get(`/api/students/${ananya.id}`));
    expect(asAdmin.medical).toBeUndefined();
    const asCounselor = await json(counselor.get(`/api/students/${ananya.id}`));
    expect(asCounselor.medical).toMatchObject({ allergies: 'Peanuts', conditions: 'Asthma' });
    const raw = await withTenant(
      h.t.handle,
      { schoolId: A.schoolId },
      async (tx) => (await tx.select().from(schema.medicalProfile))[0]!,
    );
    expect(raw.allergiesEnc).toMatch(/^v1:/);
  });
});

describe('staff and workload (T2.4, T2.5)', () => {
  it('rejects duplicate employee codes and masks PAN/bank', async () => {
    const dup = await admin.post('/api/staff', {
      branchId: A.branchId,
      employeeCode: 'T001',
      firstName: 'Dup',
      designation: 'Clerk',
      dateOfJoining: '2020-01-01',
    });
    expect(dup.status).toBe(409);
    const s = await json(
      admin.post('/api/staff', {
        branchId: A.branchId,
        employeeCode: 'A001',
        firstName: 'Mita',
        designation: 'Accountant',
        staffType: 'admin',
        dateOfJoining: '2019-04-01',
        pan: 'ABCDE1234F',
        bank: { accountNo: '123456789012', ifsc: 'SBIN0001234' },
      }),
    );
    const detail = await json(admin.get(`/api/staff/${s.id}`));
    expect(detail.staff.panMasked).toBe('••••••234F');
    expect(detail.staff.bankMasked.accountNo).toBe('••••••••9012');
    expect(JSON.stringify(detail)).not.toContain('ABCDE1234F');
  });

  it('computes teacher workload', async () => {
    const w = await json(admin.get('/api/academics/workload'));
    const sourav = w.load.find((l: { name: string }) => l.name === 'Sourav Das');
    expect(sourav).toMatchObject({ periods: 6, sections: 1, subjects: 1 });
  });
});

describe('documents in R2 with signed URLs', () => {
  it('uploads a document and serves it only with a valid signature', async () => {
    const ananya = (await json(admin.get('/api/students?q=ananya'))).items[0];
    const fd = new FormData();
    fd.set('kind', 'birth_certificate');
    fd.set(
      'file',
      new File([new Uint8Array([37, 80, 68, 70])], 'bc.pdf', { type: 'application/pdf' }),
    );
    const up = await admin.raw(`/api/students/${ananya.id}/documents`, {
      method: 'POST',
      body: fd,
    });
    expect(up.status).toBe(201);
    const { url } = await json(up);
    expect(url).toMatch(/^\/files\/.+\?exp=\d+&sig=/);
    const ok = await h.app.request(`https://people.edugex.com${url}`);
    expect(ok.status).toBe(200);
    expect(ok.headers.get('content-type')).toBe('application/pdf');
    const tampered = await h.app.request(
      `https://people.edugex.com${url.replace(/sig=.{4}/, 'sig=AAAA')}`,
    );
    expect(tampered.status).toBe(404);
  });

  it('rejects disallowed file types', async () => {
    const ananya = (await json(admin.get('/api/students?q=ananya'))).items[0];
    const fd = new FormData();
    fd.set('kind', 'other');
    fd.set('file', new File(['<script>'], 'x.html', { type: 'text/html' }));
    expect(
      (await admin.raw(`/api/students/${ananya.id}/documents`, { method: 'POST', body: fd }))
        .status,
    ).toBe(400);
  });
});
