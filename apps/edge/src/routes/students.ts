import { can, fieldCipher, isValidAadhaar, maskTail } from '@edugex/core';
import {
  addMember,
  addTimeline,
  allocateNumber,
  authDrizzle,
  currentYear,
  fiscalYearOf,
  keyset,
  newId,
  page,
  schema,
  upsertPhoneUser,
  withTenant,
  type TenantTx,
} from '@edugex/db';
import { and, desc, eq, ilike, inArray, isNull, or, sql } from 'drizzle-orm';
import { Hono, type Context } from 'hono';
import { z } from 'zod';
import { audit } from '../lib/audit';
import { badRequest, conflict, notFound } from '../lib/errors';
import { signFileUrl } from '../lib/files';
import { memberOf, requireMember, requirePerm, scopeFor, tenantCtx } from '../middleware/context';
import { studentIdFilter } from '../services/scopes';
import type { AppEnv } from '../types';

export const studentRoutes = new Hono<AppEnv>();
studentRoutes.use('*', requireMember);

const S = schema.student;
const E = schema.enrolment;
const phone = z.string().regex(/^\+91[6-9]\d{9}$/, 'Use +91 followed by a 10-digit mobile number');
const date = z.iso.date();

const guardianIn = z.object({
  name: z.string().min(2).max(120),
  relation: z.enum(['father', 'mother', 'guardian', 'grandparent', 'sibling', 'other']),
  phone: phone.optional(),
  email: z.email().optional(),
  occupation: z.string().max(80).optional(),
  isPrimary: z.boolean().default(false),
  createLogin: z.boolean().default(true),
});

const studentCore = {
  firstName: z.string().min(1).max(60),
  middleName: z.string().max(60).nullable().optional(),
  lastName: z.string().max(60).nullable().optional(),
  gender: z.enum(['M', 'F', 'O']),
  dob: date,
  bloodGroup: z.enum(['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']).nullable().optional(),
  category: z.enum(['GEN', 'OBC', 'SC', 'ST', 'EWS']).nullable().optional(),
  religion: z.string().max(40).nullable().optional(),
  motherTongue: z.string().max(40).nullable().optional(),
  apaarId: z.string().max(20).nullable().optional(),
  pen: z.string().max(20).nullable().optional(),
  houseId: z.uuid().nullable().optional(),
  address: z.record(z.string(), z.string().max(200)).optional(),
  aadhaar: z.string().refine(isValidAadhaar, 'Invalid Aadhaar number').nullable().optional(),
};

const admissionIn = z.object({
  ...studentCore,
  branchId: z.uuid().optional(),
  admissionNo: z.string().max(40).optional(),
  admissionDate: date,
  sectionId: z.uuid(),
  rollNo: z.number().int().min(1).max(999).optional(),
  guardians: z.array(guardianIn).min(1).max(4),
  previousSchool: z
    .object({
      name: z.string(),
      board: z.string().optional(),
      lastClass: z.string().optional(),
      tcNo: z.string().optional(),
    })
    .optional(),
  /** Skip duplicate detection after the user reviewed the candidates. */
  force: z.boolean().default(false),
});

export const cipherFor = (c: Context<AppEnv>) =>
  fieldCipher(c.get('deps').secrets.fieldEncryption, tenantCtx(c).schoolId);

/** Visible-student predicate for list/detail under the member's scope. */
function scopeWhere(c: Context<AppEnv>) {
  return studentIdFilter(c, scopeFor(c, 'students.view'), S.id, E.sectionId);
}

const listQuery = z.object({
  cursor: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(200).optional(),
  q: z.string().max(80).optional(),
  classId: z.uuid().optional(),
  sectionId: z.uuid().optional(),
  status: z.enum(['active', 'alumni', 'transferred', 'left', 'suspended']).optional(),
  academicYearId: z.uuid().optional(),
});

/** Students with their enrolment in the selected (default current) year. Keyset on name. */
studentRoutes.get('/', requirePerm('students.view'), async (c) => {
  const p = listQuery.parse(c.req.query());
  const result = await withTenant(
    c.get('deps').db,
    tenantCtx(c),
    async (tx) => {
      const yearId = p.academicYearId ?? (await currentYear(tx)).id;
      const k = keyset({ sort: S.nameSearch, id: S.id, cursor: p.cursor, limit: p.limit });
      const q = p.q?.trim().toLowerCase();
      const rows = await tx
        .select({
          id: S.id,
          admissionNo: S.admissionNo,
          firstName: S.firstName,
          lastName: S.lastName,
          nameSearch: S.nameSearch,
          gender: S.gender,
          dob: S.dob,
          status: S.status,
          photoKey: S.photoKey,
          enrolmentId: E.id,
          classId: E.classId,
          sectionId: E.sectionId,
          rollNo: E.rollNo,
          className: schema.klass.name,
          sectionName: schema.section.name,
        })
        .from(S)
        .leftJoin(E, and(eq(E.studentId, S.id), eq(E.academicYearId, yearId)))
        .leftJoin(schema.klass, eq(schema.klass.id, E.classId))
        .leftJoin(schema.section, eq(schema.section.id, E.sectionId))
        .where(
          and(
            isNull(S.deletedAt),
            k.where,
            scopeWhere(c),
            q
              ? or(
                  ilike(S.nameSearch, `%${q.replace(/[\\%_]/g, '\\$&')}%`),
                  eq(sql`lower(${S.admissionNo})`, q),
                )
              : undefined,
            p.classId ? eq(E.classId, p.classId) : undefined,
            p.sectionId ? eq(E.sectionId, p.sectionId) : undefined,
            p.status ? eq(S.status, p.status) : undefined,
          ),
        )
        .orderBy(...k.orderBy)
        .limit(k.take);
      return page(rows, k.limit, 'nameSearch');
    },
    { readOnly: true },
  );
  return c.json(result);
});

async function loadStudentForScope(tx: TenantTx, c: Context<AppEnv>, id: string) {
  const row = (
    await tx
      .select({ s: S })
      .from(S)
      .leftJoin(E, and(eq(E.studentId, S.id), eq(E.status, 'active')))
      .where(and(eq(S.id, id), isNull(S.deletedAt), scopeWhere(c)))
      .limit(1)
  )[0];
  return row?.s ?? null;
}

studentRoutes.get('/:id', requirePerm('students.view'), async (c) => {
  const id = z.uuid().parse(c.req.param('id'));
  const m = memberOf(c);
  const deps = c.get('deps');
  const out = await withTenant(
    deps.db,
    tenantCtx(c),
    async (tx) => {
      const s = await loadStudentForScope(tx, c, id);
      if (!s) return null;
      const guardians = await tx
        .select({ g: schema.guardian, link: schema.studentGuardian })
        .from(schema.studentGuardian)
        .innerJoin(schema.guardian, eq(schema.guardian.id, schema.studentGuardian.guardianId))
        .where(eq(schema.studentGuardian.studentId, id));
      const enrolments = await tx
        .select({
          e: E,
          year: schema.academicYear.name,
          className: schema.klass.name,
          sectionName: schema.section.name,
        })
        .from(E)
        .innerJoin(schema.academicYear, eq(schema.academicYear.id, E.academicYearId))
        .innerJoin(schema.klass, eq(schema.klass.id, E.classId))
        .innerJoin(schema.section, eq(schema.section.id, E.sectionId))
        .where(eq(E.studentId, id))
        .orderBy(desc(schema.academicYear.startsOn));
      const documents = await tx
        .select()
        .from(schema.studentDocument)
        .where(
          and(eq(schema.studentDocument.studentId, id), isNull(schema.studentDocument.deletedAt)),
        );
      const timeline = await tx
        .select()
        .from(schema.studentTimeline)
        .where(eq(schema.studentTimeline.studentId, id))
        .orderBy(desc(schema.studentTimeline.at))
        .limit(50);
      // Health data only for health roles or the student's own family (DPDP purpose limitation).
      const healthScope = m.perms['health.view'];
      const activeSection = enrolments.find((r) => r.e.status === 'active')?.e.sectionId;
      const healthAllowed =
        healthScope === 'school' ||
        (healthScope === 'children' && m.childStudentIds.includes(id)) ||
        (healthScope === 'self' && m.studentId === id) ||
        (healthScope === 'section' &&
          Boolean(activeSection) &&
          m.sectionIds.includes(activeSection!));
      const medical = healthAllowed
        ? ((
            await tx
              .select()
              .from(schema.medicalProfile)
              .where(eq(schema.medicalProfile.studentId, id))
              .limit(1)
          )[0] ?? null)
        : undefined;
      return { s, guardians, enrolments, documents, timeline, medical };
    },
    { readOnly: true },
  );
  if (!out) throw notFound('Student');
  const cipher = await cipherFor(c);
  const showIds = can(m.perms, 'students.update', 'school');
  const aadhaar =
    out.s.aadhaarEnc && showIds ? maskTail(await cipher.decrypt(out.s.aadhaarEnc)) : null;
  let medical: unknown = undefined;
  if (out.medical) {
    const dec = async (v: string | null) => (v ? cipher.decrypt(v) : null);
    medical = {
      bloodGroup: out.medical.bloodGroup,
      allergies: await dec(out.medical.allergiesEnc),
      conditions: await dec(out.medical.conditionsEnc),
      medications: await dec(out.medical.medicationsEnc),
      doctor: out.medical.doctor,
      emergencyContact: out.medical.emergencyContact,
    };
  }
  const docs = await Promise.all(
    out.documents.map(async (d) => ({
      ...d,
      url: await signFileUrl(deps.secrets.filesSigning, d.fileKey, 600, deps.now().getTime()),
    })),
  );
  const photoUrl = out.s.photoKey
    ? await signFileUrl(deps.secrets.filesSigning, out.s.photoKey, 3600, deps.now().getTime())
    : null;
  const { aadhaarEnc: _a, aadhaarBidx: _b, ...student } = out.s;
  return c.json({
    student: { ...student, aadhaarMasked: aadhaar, photoUrl },
    guardians: out.guardians.map(({ g, link }) => {
      const { aadhaarEnc: _ga, aadhaarBidx: _gb, ...rest } = g;
      return {
        ...rest,
        relation: link.relation,
        isPrimary: link.isPrimary,
        canPickup: link.canPickup,
        receivesAlerts: link.receivesAlerts,
      };
    }),
    enrolments: out.enrolments.map((r) => ({
      ...r.e,
      year: r.year,
      className: r.className,
      sectionName: r.sectionName,
    })),
    documents: docs,
    timeline: out.timeline,
    medical,
  });
});

/** Possible duplicates: same DOB + first name, or a shared guardian phone. */
async function duplicateCandidates(
  tx: TenantTx,
  b: z.infer<typeof admissionIn>,
  aadhaarBidx: string | null,
) {
  const phones = b.guardians.map((g) => g.phone).filter((p): p is string => Boolean(p));
  const rows = await tx
    .selectDistinct({
      id: S.id,
      admissionNo: S.admissionNo,
      firstName: S.firstName,
      lastName: S.lastName,
      dob: S.dob,
    })
    .from(S)
    .leftJoin(schema.studentGuardian, eq(schema.studentGuardian.studentId, S.id))
    .leftJoin(schema.guardian, eq(schema.guardian.id, schema.studentGuardian.guardianId))
    .where(
      and(
        isNull(S.deletedAt),
        or(
          and(eq(S.dob, b.dob), eq(sql`lower(${S.firstName})`, b.firstName.toLowerCase())),
          aadhaarBidx ? eq(S.aadhaarBidx, aadhaarBidx) : undefined,
          phones.length ? and(inArray(schema.guardian.phone, phones), eq(S.dob, b.dob)) : undefined,
        ),
      ),
    )
    .limit(10);
  return rows;
}

/** Admission: student + enrolment + guardians (+ parent logins) + timeline, in one transaction. */
studentRoutes.post('/', requirePerm('students.create', 'school'), async (c) => {
  const b = admissionIn.parse(await c.req.json());
  const deps = c.get('deps');
  const cipher = await cipherFor(c);
  const aadhaarEnc = b.aadhaar ? await cipher.encrypt(b.aadhaar.replace(/\s/g, '')) : null;
  const aadhaarBidx = b.aadhaar ? await cipher.blindIndex(b.aadhaar) : null;

  // Identities live on global auth tables, outside the tenant transaction (idempotent upserts).
  const loginFor = new Map<string, string>();
  for (const g of b.guardians)
    if (g.phone && g.createLogin)
      loginFor.set(g.phone, await upsertPhoneUser(authDrizzle(deps.db), g.phone, g.name));

  const result = await withTenant(deps.db, tenantCtx(c), async (tx) => {
    if (!b.force) {
      const dups = await duplicateCandidates(tx, b, aadhaarBidx);
      if (dups.length) return { duplicates: dups };
    }
    const section = (
      await tx.select().from(schema.section).where(eq(schema.section.id, b.sectionId)).limit(1)
    )[0];
    if (!section) throw badRequest('Section not found');
    const year = await currentYear(tx);
    if (section.academicYearId !== year.id)
      throw badRequest('Section is not in the current academic year');
    const branchId = b.branchId ?? section.branchId;
    const admissionNo =
      b.admissionNo ??
      (
        await allocateNumber(tx, {
          branchId,
          series: 'admission',
          fiscalYear: fiscalYearOf(new Date(b.admissionDate)),
        })
      ).formatted;
    const studentId = newId();
    await tx.insert(S).values({
      id: studentId,
      schoolId: tx.ctx.schoolId,
      branchId,
      admissionNo,
      firstName: b.firstName,
      middleName: b.middleName ?? null,
      lastName: b.lastName ?? null,
      gender: b.gender,
      dob: b.dob,
      bloodGroup: b.bloodGroup ?? null,
      category: b.category ?? null,
      religion: b.religion ?? null,
      motherTongue: b.motherTongue ?? null,
      apaarId: b.apaarId ?? null,
      pen: b.pen ?? null,
      houseId: b.houseId ?? null,
      address: b.address ?? {},
      aadhaarEnc,
      aadhaarBidx,
      previousSchool: b.previousSchool ?? null,
      admissionDate: b.admissionDate,
    });
    await tx.insert(E).values({
      id: newId(),
      schoolId: tx.ctx.schoolId,
      academicYearId: year.id,
      studentId,
      classId: section.classId,
      sectionId: section.id,
      rollNo: b.rollNo ?? null,
      joinedOn: b.admissionDate,
    });
    const parentRole = (
      await tx
        .select({ id: schema.role.id })
        .from(schema.role)
        .where(eq(schema.role.key, 'parent'))
        .limit(1)
    )[0];
    for (const g of b.guardians) {
      // Siblings share guardians: reuse by phone.
      let guardianId = g.phone
        ? (
            await tx
              .select({ id: schema.guardian.id })
              .from(schema.guardian)
              .where(and(eq(schema.guardian.phone, g.phone), isNull(schema.guardian.deletedAt)))
              .limit(1)
          )[0]?.id
        : undefined;
      if (!guardianId) {
        guardianId = newId();
        await tx
          .insert(schema.guardian)
          .values({
            id: guardianId,
            schoolId: tx.ctx.schoolId,
            name: g.name,
            phone: g.phone ?? null,
            email: g.email ?? null,
            occupation: g.occupation ?? null,
          });
      }
      await tx
        .insert(schema.studentGuardian)
        .values({
          schoolId: tx.ctx.schoolId,
          studentId,
          guardianId,
          relation: g.relation,
          isPrimary: g.isPrimary,
        })
        .onConflictDoNothing();
      const userId = g.phone ? loginFor.get(g.phone) : undefined;
      if (userId && parentRole) {
        const membershipId = await addMember(tx, {
          schoolId: tx.ctx.schoolId,
          userId,
          displayName: g.name,
          roleIds: [parentRole.id],
          guardianId,
        });
        await tx
          .update(schema.guardian)
          .set({ membershipId })
          .where(eq(schema.guardian.id, guardianId));
      }
    }
    await addTimeline(tx, studentId, 'admission', `Admitted (${admissionNo})`, {
      sectionId: section.id,
    });
    await audit(tx, c, {
      action: 'admit',
      entity: 'student',
      entityId: studentId,
      after: { admissionNo, sectionId: section.id, guardians: b.guardians.length },
    });
    return { id: studentId, admissionNo };
  });
  if ('duplicates' in result)
    return c.json(
      {
        error: {
          code: 'possible_duplicate',
          message: 'Possible duplicate students found',
          details: result.duplicates,
        },
      },
      409,
    );
  return c.json(result, 201);
});

const studentPatch = z
  .object({
    ...studentCore,
    status: z.enum(['active', 'alumni', 'transferred', 'left', 'suspended']).optional(),
  })
  .partial();

studentRoutes.patch('/:id', requirePerm('students.update'), async (c) => {
  const id = z.uuid().parse(c.req.param('id'));
  const b = studentPatch.parse(await c.req.json());
  const cipher = await cipherFor(c);
  const { aadhaar, ...rest } = b;
  const patch: Record<string, unknown> = { ...rest, updatedAt: c.get('deps').now() };
  if (aadhaar !== undefined) {
    patch.aadhaarEnc = aadhaar ? await cipher.encrypt(aadhaar.replace(/\s/g, '')) : null;
    patch.aadhaarBidx = aadhaar ? await cipher.blindIndex(aadhaar) : null;
  }
  const row = await withTenant(c.get('deps').db, tenantCtx(c), async (tx) => {
    const before = await loadStudentForScope(tx, c, id);
    if (!before) throw notFound('Student');
    const [after] = await tx.update(S).set(patch).where(eq(S.id, id)).returning();
    await audit(tx, c, { action: 'update', entity: 'student', entityId: id, before, after });
    if (b.status && b.status !== before.status)
      await addTimeline(tx, id, 'status', `Status changed to ${b.status}`);
    return after!;
  });
  const { aadhaarEnc: _a, aadhaarBidx: _b, ...safe } = row;
  return c.json(safe);
});

studentRoutes.delete('/:id', requirePerm('students.delete', 'school'), async (c) => {
  const id = z.uuid().parse(c.req.param('id'));
  await withTenant(c.get('deps').db, tenantCtx(c), async (tx) => {
    const r = await tx
      .update(S)
      .set({ deletedAt: c.get('deps').now() })
      .where(and(eq(S.id, id), isNull(S.deletedAt)))
      .returning({ id: S.id });
    if (!r.length) throw notFound('Student');
    await audit(tx, c, { action: 'soft_delete', entity: 'student', entityId: id });
  });
  return c.body(null, 204);
});

/** Link an additional guardian (or an existing one by phone) to a student. */
studentRoutes.post('/:id/guardians', requirePerm('guardians.create', 'school'), async (c) => {
  const id = z.uuid().parse(c.req.param('id'));
  const g = guardianIn.parse(await c.req.json());
  const deps = c.get('deps');
  const userId =
    g.phone && g.createLogin ? await upsertPhoneUser(authDrizzle(deps.db), g.phone, g.name) : null;
  const out = await withTenant(deps.db, tenantCtx(c), async (tx) => {
    const s = await loadStudentForScope(tx, c, id);
    if (!s) throw notFound('Student');
    let guardianId = g.phone
      ? (
          await tx
            .select({ id: schema.guardian.id })
            .from(schema.guardian)
            .where(eq(schema.guardian.phone, g.phone))
            .limit(1)
        )[0]?.id
      : undefined;
    if (!guardianId) {
      guardianId = newId();
      await tx
        .insert(schema.guardian)
        .values({
          id: guardianId,
          schoolId: tx.ctx.schoolId,
          name: g.name,
          phone: g.phone ?? null,
          email: g.email ?? null,
          occupation: g.occupation ?? null,
        });
    }
    const exists = await tx
      .select()
      .from(schema.studentGuardian)
      .where(
        and(
          eq(schema.studentGuardian.studentId, id),
          eq(schema.studentGuardian.guardianId, guardianId),
        ),
      );
    if (exists.length) throw conflict('Guardian is already linked');
    await tx
      .insert(schema.studentGuardian)
      .values({
        schoolId: tx.ctx.schoolId,
        studentId: id,
        guardianId,
        relation: g.relation,
        isPrimary: g.isPrimary,
      });
    if (userId) {
      const parentRole = (
        await tx
          .select({ id: schema.role.id })
          .from(schema.role)
          .where(eq(schema.role.key, 'parent'))
          .limit(1)
      )[0];
      if (parentRole) {
        const membershipId = await addMember(tx, {
          schoolId: tx.ctx.schoolId,
          userId,
          displayName: g.name,
          roleIds: [parentRole.id],
          guardianId,
        });
        await tx
          .update(schema.guardian)
          .set({ membershipId })
          .where(eq(schema.guardian.id, guardianId));
      }
    }
    await audit(tx, c, {
      action: 'link_guardian',
      entity: 'student',
      entityId: id,
      after: { guardianId, relation: g.relation },
    });
    return { guardianId };
  });
  return c.json(out, 201);
});

studentRoutes.delete(
  '/:id/guardians/:guardianId',
  requirePerm('guardians.update', 'school'),
  async (c) => {
    const id = z.uuid().parse(c.req.param('id'));
    const gid = z.uuid().parse(c.req.param('guardianId'));
    await withTenant(c.get('deps').db, tenantCtx(c), async (tx) => {
      const links = await tx
        .select()
        .from(schema.studentGuardian)
        .where(eq(schema.studentGuardian.studentId, id));
      if (links.length <= 1) throw badRequest('A student must keep at least one guardian');
      await tx
        .delete(schema.studentGuardian)
        .where(
          and(eq(schema.studentGuardian.studentId, id), eq(schema.studentGuardian.guardianId, gid)),
        );
      await audit(tx, c, {
        action: 'unlink_guardian',
        entity: 'student',
        entityId: id,
        before: { guardianId: gid },
      });
    });
    return c.body(null, 204);
  },
);

const medicalIn = z.object({
  bloodGroup: z.string().max(4).nullable().optional(),
  allergies: z.string().max(2000).nullable().optional(),
  conditions: z.string().max(2000).nullable().optional(),
  medications: z.string().max(2000).nullable().optional(),
  doctor: z.object({ name: z.string(), phone: z.string().optional() }).nullable().optional(),
  emergencyContact: z
    .object({ name: z.string(), phone: z.string(), relation: z.string().optional() })
    .nullable()
    .optional(),
});

studentRoutes.put('/:id/medical', requirePerm('health.manage', 'school'), async (c) => {
  const id = z.uuid().parse(c.req.param('id'));
  const b = medicalIn.parse(await c.req.json());
  const cipher = await cipherFor(c);
  const encOrNull = async (v: string | null | undefined) => (v ? cipher.encrypt(v) : null);
  const values = {
    schoolId: tenantCtx(c).schoolId,
    studentId: id,
    bloodGroup: b.bloodGroup ?? null,
    allergiesEnc: await encOrNull(b.allergies),
    conditionsEnc: await encOrNull(b.conditions),
    medicationsEnc: await encOrNull(b.medications),
    doctor: b.doctor ?? null,
    emergencyContact: b.emergencyContact ?? null,
    updatedBy: memberOf(c).membershipId,
    updatedAt: c.get('deps').now(),
  };
  await withTenant(c.get('deps').db, tenantCtx(c), async (tx) => {
    await tx
      .insert(schema.medicalProfile)
      .values(values)
      .onConflictDoUpdate({ target: schema.medicalProfile.studentId, set: values });
    await audit(tx, c, {
      action: 'update',
      entity: 'medical_profile',
      entityId: id,
      after: { fields: Object.keys(b) },
    });
  });
  return c.json({ ok: true });
});

const MAX_UPLOAD = 10 * 1024 * 1024;
const ALLOWED = new Set(['application/pdf', 'image/jpeg', 'image/png', 'image/webp']);

/** Upload a document (birth certificate, TC, photo…) to R2 under the school's prefix. */
studentRoutes.post('/:id/documents', requirePerm('students.update', 'school'), async (c) => {
  const id = z.uuid().parse(c.req.param('id'));
  const form = await c.req.formData();
  const file = form.get('file');
  const kind = z
    .enum([
      'birth_certificate',
      'transfer_certificate',
      'aadhaar',
      'photo',
      'report_card',
      'caste_certificate',
      'medical',
      'other',
    ])
    .parse(form.get('kind'));
  if (!(file instanceof File)) throw badRequest('file is required');
  if (file.size > MAX_UPLOAD) throw badRequest('File too large (max 10 MB)');
  if (!ALLOWED.has(file.type)) throw badRequest('Only PDF, JPEG, PNG or WebP files');
  const deps = c.get('deps');
  const schoolId = tenantCtx(c).schoolId;
  const docId = newId();
  const key = `${schoolId}/students/${id}/${kind === 'photo' ? 'photo' : 'docs'}/${docId}`;
  const exists = await withTenant(deps.db, tenantCtx(c), (tx) => loadStudentForScope(tx, c, id), {
    readOnly: true,
  });
  if (!exists) throw notFound('Student');
  await deps.files.put(key, await file.arrayBuffer(), { contentType: file.type });
  await withTenant(deps.db, tenantCtx(c), async (tx) => {
    await tx
      .insert(schema.studentDocument)
      .values({
        id: docId,
        schoolId,
        studentId: id,
        kind,
        fileKey: key,
        fileName: file.name.slice(0, 200),
        contentType: file.type,
        sizeBytes: file.size,
      });
    if (kind === 'photo') await tx.update(S).set({ photoKey: key }).where(eq(S.id, id));
    await audit(tx, c, {
      action: 'upload',
      entity: 'student_document',
      entityId: docId,
      after: { studentId: id, kind, size: file.size },
    });
  });
  return c.json(
    {
      id: docId,
      url: await signFileUrl(deps.secrets.filesSigning, key, 600, deps.now().getTime()),
    },
    201,
  );
});

studentRoutes.delete(
  '/:id/documents/:docId',
  requirePerm('students.update', 'school'),
  async (c) => {
    const id = z.uuid().parse(c.req.param('id'));
    const docId = z.uuid().parse(c.req.param('docId'));
    await withTenant(c.get('deps').db, tenantCtx(c), async (tx) => {
      const r = await tx
        .update(schema.studentDocument)
        .set({ deletedAt: c.get('deps').now() })
        .where(and(eq(schema.studentDocument.id, docId), eq(schema.studentDocument.studentId, id)))
        .returning();
      if (!r.length) throw notFound('Document');
      await audit(tx, c, { action: 'soft_delete', entity: 'student_document', entityId: docId });
    });
    return c.body(null, 204);
  },
);

/** Parent/student view: the member's own children (or self) with current class. */
studentRoutes.get('/mine/list', async (c) => {
  const m = memberOf(c);
  const ids = m.studentId ? [m.studentId] : m.childStudentIds;
  if (!ids.length) return c.json({ items: [] });
  const rows = await withTenant(
    c.get('deps').db,
    tenantCtx(c),
    async (tx) => {
      const year = await currentYear(tx);
      return tx
        .select({
          id: S.id,
          firstName: S.firstName,
          lastName: S.lastName,
          admissionNo: S.admissionNo,
          photoKey: S.photoKey,
          className: schema.klass.name,
          sectionName: schema.section.name,
          sectionId: E.sectionId,
          enrolmentId: E.id,
        })
        .from(S)
        .leftJoin(E, and(eq(E.studentId, S.id), eq(E.academicYearId, year.id)))
        .leftJoin(schema.klass, eq(schema.klass.id, E.classId))
        .leftJoin(schema.section, eq(schema.section.id, E.sectionId))
        .where(and(inArray(S.id, ids), isNull(S.deletedAt)));
    },
    { readOnly: true },
  );
  return c.json({ items: rows });
});
