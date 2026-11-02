import { isValidAadhaar, isValidPan, maskTail, type RoleKey } from '@edugex/core';
import {
  addMember,
  authDrizzle,
  keyset,
  newId,
  page,
  schema,
  upsertUser,
  withTenant,
} from '@edugex/db';
import { and, desc, eq, ilike, inArray, isNull, or } from 'drizzle-orm';
import { Hono } from 'hono';
import { z } from 'zod';
import { audit } from '../lib/audit';
import { invalidate, scopes } from '../lib/cache';
import { badRequest, conflict, notFound } from '../lib/errors';
import { signFileUrl } from '../lib/files';
import { memberOf, requireMember, requirePerm, scopeFor, tenantCtx } from '../middleware/context';
import type { AppEnv } from '../types';
import { cipherFor } from './students';

export const staffRoutes = new Hono<AppEnv>();
staffRoutes.use('*', requireMember);

const T = schema.staff;
const date = z.iso.date();

const staffCore = {
  firstName: z.string().min(1).max(60),
  lastName: z.string().max(60).nullable().optional(),
  gender: z.enum(['M', 'F', 'O']).nullable().optional(),
  dob: date.nullable().optional(),
  phone: z
    .string()
    .regex(/^\+91[6-9]\d{9}$/)
    .nullable()
    .optional(),
  email: z.email().nullable().optional(),
  designation: z.string().min(2).max(80),
  department: z.string().max(80).nullable().optional(),
  staffType: z.enum(['teaching', 'non_teaching', 'admin', 'support']).default('teaching'),
  dateOfJoining: date,
  uan: z
    .string()
    .regex(/^\d{12}$/)
    .nullable()
    .optional(),
  esicNo: z.string().max(17).nullable().optional(),
  qualifications: z
    .array(
      z.object({
        degree: z.string(),
        institute: z.string().optional(),
        year: z.number().int().optional(),
      }),
    )
    .optional(),
  experienceYears: z.number().min(0).max(60).nullable().optional(),
  address: z.record(z.string(), z.string().max(200)).optional(),
  pan: z.string().refine(isValidPan, 'Invalid PAN').nullable().optional(),
  aadhaar: z.string().refine(isValidAadhaar, 'Invalid Aadhaar').nullable().optional(),
  bank: z
    .object({
      accountNo: z.string().regex(/^\d{9,18}$/),
      ifsc: z.string().regex(/^[A-Z]{4}0[A-Z0-9]{6}$/),
      name: z.string().optional(),
    })
    .nullable()
    .optional(),
};

const createIn = z.object({
  ...staffCore,
  branchId: z.uuid(),
  employeeCode: z.string().min(1).max(30),
  /** Create a sign-in for this staff member with these roles (email required). */
  login: z
    .object({ roles: z.array(z.string()).min(1).max(5), password: z.string().min(10).optional() })
    .optional(),
});

async function encryptIds(
  c: Parameters<typeof cipherFor>[0],
  b: { pan?: string | null; aadhaar?: string | null; bank?: unknown },
) {
  const cipher = await cipherFor(c);
  const out: Record<string, unknown> = {};
  if (b.pan !== undefined) {
    out.panEnc = b.pan ? await cipher.encrypt(b.pan.toUpperCase()) : null;
    out.panBidx = b.pan ? await cipher.blindIndex(b.pan) : null;
  }
  if (b.aadhaar !== undefined) {
    out.aadhaarEnc = b.aadhaar ? await cipher.encrypt(b.aadhaar.replace(/\s/g, '')) : null;
    out.aadhaarBidx = b.aadhaar ? await cipher.blindIndex(b.aadhaar) : null;
  }
  if (b.bank !== undefined)
    out.bankEnc = b.bank ? await cipher.encrypt(JSON.stringify(b.bank)) : null;
  return out;
}

const strip = <R extends Record<string, unknown>>(r: R) => {
  const {
    panEnc: _p,
    panBidx: _pb,
    aadhaarEnc: _a,
    aadhaarBidx: _ab,
    bankEnc: _b,
    ...rest
  } = r as Record<string, unknown>;
  return rest;
};

staffRoutes.get('/', requirePerm('staff.view'), async (c) => {
  const p = z
    .object({
      cursor: z.string().optional(),
      limit: z.coerce.number().int().max(200).optional(),
      q: z.string().max(80).optional(),
      department: z.string().optional(),
      staffType: z.string().optional(),
      status: z.string().optional(),
    })
    .parse(c.req.query());
  const scope = scopeFor(c, 'staff.view');
  const m = memberOf(c);
  const k = keyset({ sort: T.nameSearch, id: T.id, cursor: p.cursor, limit: p.limit });
  const q = p.q?.toLowerCase().replace(/[\\%_]/g, '\\$&');
  const rows = await withTenant(
    c.get('deps').db,
    tenantCtx(c),
    (tx) =>
      tx
        .select()
        .from(T)
        .where(
          and(
            isNull(T.deletedAt),
            k.where,
            scope === 'school'
              ? undefined
              : eq(T.id, m.staffId ?? '00000000-0000-0000-0000-000000000000'),
            q ? or(ilike(T.nameSearch, `%${q}%`), ilike(T.employeeCode, `%${q}%`)) : undefined,
            p.department ? eq(T.department, p.department) : undefined,
            p.staffType ? eq(T.staffType, p.staffType) : undefined,
            p.status ? eq(T.status, p.status) : undefined,
          ),
        )
        .orderBy(...k.orderBy)
        .limit(k.take),
    { readOnly: true },
  );
  const pg = page(rows, k.limit, 'nameSearch');
  return c.json({ ...pg, items: pg.items.map(strip) });
});

staffRoutes.get('/:id', requirePerm('staff.view'), async (c) => {
  const id = z.uuid().parse(c.req.param('id'));
  const m = memberOf(c);
  if (scopeFor(c, 'staff.view') !== 'school' && m.staffId !== id) throw notFound('Staff');
  const deps = c.get('deps');
  const out = await withTenant(
    deps.db,
    tenantCtx(c),
    async (tx) => {
      const s = (
        await tx
          .select()
          .from(T)
          .where(and(eq(T.id, id), isNull(T.deletedAt)))
          .limit(1)
      )[0];
      if (!s) return null;
      const contracts = await tx
        .select()
        .from(schema.staffContract)
        .where(eq(schema.staffContract.staffId, id))
        .orderBy(desc(schema.staffContract.startsOn));
      const documents = await tx
        .select()
        .from(schema.staffDocument)
        .where(and(eq(schema.staffDocument.staffId, id), isNull(schema.staffDocument.deletedAt)));
      const subjects = await tx
        .select({
          id: schema.sectionSubject.id,
          sectionId: schema.sectionSubject.sectionId,
          subject: schema.subject.name,
          section: schema.section.name,
          className: schema.klass.name,
          periods: schema.sectionSubject.periodsPerWeek,
        })
        .from(schema.sectionSubject)
        .innerJoin(schema.subject, eq(schema.subject.id, schema.sectionSubject.subjectId))
        .innerJoin(schema.section, eq(schema.section.id, schema.sectionSubject.sectionId))
        .innerJoin(schema.klass, eq(schema.klass.id, schema.section.classId))
        .innerJoin(
          schema.academicYear,
          eq(schema.academicYear.id, schema.sectionSubject.academicYearId),
        )
        .where(and(eq(schema.sectionSubject.staffId, id), eq(schema.academicYear.isCurrent, true)));
      return { s, contracts, documents, subjects };
    },
    { readOnly: true },
  );
  if (!out) throw notFound('Staff');
  const cipher = await cipherFor(c);
  const sensitive = m.perms['staff.update'] === 'school' || m.staffId === id;
  const bank =
    sensitive && out.s.bankEnc
      ? (JSON.parse(await cipher.decrypt(out.s.bankEnc)) as { accountNo: string; ifsc: string })
      : null;
  return c.json({
    staff: {
      ...strip(out.s),
      panMasked: sensitive && out.s.panEnc ? maskTail(await cipher.decrypt(out.s.panEnc)) : null,
      aadhaarMasked:
        sensitive && out.s.aadhaarEnc ? maskTail(await cipher.decrypt(out.s.aadhaarEnc)) : null,
      bankMasked: bank ? { accountNo: maskTail(bank.accountNo), ifsc: bank.ifsc } : null,
    },
    contracts: out.contracts,
    documents: await Promise.all(
      out.documents.map(async (d) => ({
        ...d,
        url: await signFileUrl(deps.secrets.filesSigning, d.fileKey, 600, deps.now().getTime()),
      })),
    ),
    subjects: out.subjects,
    totalPeriods: out.subjects.reduce((a, s) => a + s.periods, 0),
  });
});

staffRoutes.post('/', requirePerm('staff.create', 'school'), async (c) => {
  const b = createIn.parse(await c.req.json());
  const deps = c.get('deps');
  const { pan, aadhaar, bank, login, ...rest } = b;
  const enc = await encryptIds(c, { pan, aadhaar, bank });
  let userId: string | null = null;
  if (login) {
    if (!b.email) throw badRequest('Email is required to create a sign-in');
    let hash: string | null = null;
    if (login.password) {
      const { hashPassword } = await import('better-auth/crypto');
      hash = await hashPassword(login.password);
    }
    userId = await upsertUser(authDrizzle(deps.db), {
      name: `${b.firstName} ${b.lastName ?? ''}`.trim(),
      email: b.email,
      phone: b.phone ?? null,
      passwordHash: hash,
    });
  }
  const out = await withTenant(deps.db, tenantCtx(c), async (tx) => {
    const dup = await tx
      .select({ id: T.id })
      .from(T)
      .where(eq(T.employeeCode, b.employeeCode))
      .limit(1);
    if (dup.length) throw conflict('Employee code already in use');
    const id = newId();
    const [row] = await tx
      .insert(T)
      .values({
        ...rest,
        ...enc,
        id,
        schoolId: tx.ctx.schoolId,
        qualifications: rest.qualifications ?? [],
        address: rest.address ?? {},
        experienceYears: rest.experienceYears == null ? null : String(rest.experienceYears),
      } as typeof T.$inferInsert)
      .returning();
    if (userId && login) {
      const roles = await tx
        .select({ id: schema.role.id, key: schema.role.key })
        .from(schema.role)
        .where(inArray(schema.role.key, login.roles));
      if (roles.length !== login.roles.length) throw badRequest('Unknown role in login.roles');
      if (roles.some((r) => (r.key as RoleKey) === 'super_admin')) throw badRequest('Not allowed');
      const membershipId = await addMember(tx, {
        schoolId: tx.ctx.schoolId,
        userId,
        displayName: `${b.firstName} ${b.lastName ?? ''}`.trim(),
        roleIds: roles.map((r) => r.id),
        staffId: id,
      });
      await tx.update(T).set({ membershipId }).where(eq(T.id, id));
    }
    await audit(tx, c, { action: 'create', entity: 'staff', entityId: id, after: strip(row!) });
    return strip(row!);
  });
  if (login) await invalidate(deps.kv, scopes.perms(tenantCtx(c).schoolId));
  return c.json(out, 201);
});

staffRoutes.patch('/:id', requirePerm('staff.update', 'school'), async (c) => {
  const id = z.uuid().parse(c.req.param('id'));
  const b = z
    .object({
      ...staffCore,
      status: z.enum(['active', 'on_leave', 'resigned', 'terminated', 'retired']).optional(),
      dateOfLeaving: date.nullable().optional(),
    })
    .partial()
    .parse(await c.req.json());
  const { pan, aadhaar, bank, ...rest } = b;
  const enc = await encryptIds(c, { pan, aadhaar, bank });
  const row = await withTenant(c.get('deps').db, tenantCtx(c), async (tx) => {
    const before = (
      await tx
        .select()
        .from(T)
        .where(and(eq(T.id, id), isNull(T.deletedAt)))
        .for('update')
        .limit(1)
    )[0];
    if (!before) throw notFound('Staff');
    const patch = {
      ...rest,
      ...enc,
      updatedAt: c.get('deps').now(),
      ...(rest.experienceYears !== undefined
        ? { experienceYears: rest.experienceYears == null ? null : String(rest.experienceYears) }
        : {}),
    };
    const [after] = await tx
      .update(T)
      .set(patch as Partial<typeof T.$inferInsert>)
      .where(eq(T.id, id))
      .returning();
    await audit(tx, c, {
      action: 'update',
      entity: 'staff',
      entityId: id,
      before: strip(before),
      after: strip(after!),
    });
    return strip(after!);
  });
  return c.json(row);
});

staffRoutes.post('/:id/contracts', requirePerm('staff.update', 'school'), async (c) => {
  const id = z.uuid().parse(c.req.param('id'));
  const b = z
    .object({
      kind: z.enum(['permanent', 'probation', 'contract', 'part_time', 'guest']),
      startsOn: date,
      endsOn: date.nullable().optional(),
      ctcPaise: z.number().int().min(0).nullable().optional(),
      notes: z.string().max(500).nullable().optional(),
    })
    .refine((v) => !v.endsOn || v.endsOn >= v.startsOn, 'endsOn must be after startsOn')
    .parse(await c.req.json());
  const row = await withTenant(c.get('deps').db, tenantCtx(c), async (tx) => {
    const s = (await tx.select({ id: T.id }).from(T).where(eq(T.id, id)).limit(1))[0];
    if (!s) throw notFound('Staff');
    const [r] = await tx
      .insert(schema.staffContract)
      .values({
        id: newId(),
        schoolId: tx.ctx.schoolId,
        staffId: id,
        kind: b.kind,
        startsOn: b.startsOn,
        endsOn: b.endsOn ?? null,
        ctcPaise: b.ctcPaise ?? null,
        notes: b.notes ?? null,
      })
      .returning();
    await audit(tx, c, { action: 'create', entity: 'staff_contract', entityId: r!.id, after: r });
    return r;
  });
  return c.json(row, 201);
});

staffRoutes.post('/:id/documents', requirePerm('staff.update', 'school'), async (c) => {
  const id = z.uuid().parse(c.req.param('id'));
  const form = await c.req.formData();
  const file = form.get('file');
  const kind = z
    .enum([
      'resume',
      'id_proof',
      'qualification',
      'experience',
      'appointment_letter',
      'photo',
      'other',
    ])
    .parse(form.get('kind'));
  if (!(file instanceof File)) throw badRequest('file is required');
  if (file.size > 10 * 1024 * 1024) throw badRequest('File too large (max 10 MB)');
  if (!['application/pdf', 'image/jpeg', 'image/png', 'image/webp'].includes(file.type))
    throw badRequest('Only PDF, JPEG, PNG or WebP files');
  const deps = c.get('deps');
  const docId = newId();
  const key = `${tenantCtx(c).schoolId}/staff/${id}/${docId}`;
  await deps.files.put(key, await file.arrayBuffer(), { contentType: file.type });
  await withTenant(deps.db, tenantCtx(c), async (tx) => {
    const s = (await tx.select({ id: T.id }).from(T).where(eq(T.id, id)).limit(1))[0];
    if (!s) throw notFound('Staff');
    await tx
      .insert(schema.staffDocument)
      .values({
        id: docId,
        schoolId: tx.ctx.schoolId,
        staffId: id,
        kind,
        fileKey: key,
        fileName: file.name.slice(0, 200),
        contentType: file.type,
        sizeBytes: file.size,
      });
    if (kind === 'photo') await tx.update(T).set({ photoKey: key }).where(eq(T.id, id));
    await audit(tx, c, {
      action: 'upload',
      entity: 'staff_document',
      entityId: docId,
      after: { staffId: id, kind },
    });
  });
  return c.json({ id: docId }, 201);
});
