import { schema, withTenant } from '@edugex/db';
import { and, eq, inArray, ne } from 'drizzle-orm';
import { Hono, type Context } from 'hono';
import { z } from 'zod';
import { audit } from '../lib/audit';
import { invalidate, scopes } from '../lib/cache';
import { badRequest } from '../lib/errors';
import { resource } from '../lib/resource';
import { requireMember, requirePerm, tenantCtx } from '../middleware/context';
import type { AppEnv } from '../types';

export const settingsRoutes = new Hono<AppEnv>();
settingsRoutes.use('*', requireMember);

const date = z.iso.date();
const bumpSettings = async (c: Context<AppEnv>) => {
  const t = tenantCtx(c);
  await invalidate(c.get('deps').kv, scopes.settings(t.schoolId));
  const slug = c.get('tenant')?.slug;
  if (slug) await invalidate(c.get('deps').kv, scopes.tenantBySlug(slug));
};

/** Every module a school can toggle. Disabled modules are hidden in the UI and 404 in the API. */
export const MODULE_KEYS = [
  'admissions',
  'academics',
  'attendance',
  'exams',
  'fees',
  'payroll',
  'communication',
  'chat',
  'transport',
  'hostel',
  'library',
  'inventory',
  'health',
  'frontoffice',
  'events',
  'alumni',
  'reports',
] as const;

settingsRoutes.get('/school', async (c) => {
  const row = await withTenant(
    c.get('deps').db,
    tenantCtx(c),
    async (tx) => (await tx.select().from(schema.school).limit(1))[0],
    {
      readOnly: true,
    },
  );
  return c.json(row);
});

settingsRoutes.patch('/school', requirePerm('settings.update', 'school'), async (c) => {
  const body = z
    .object({
      name: z.string().min(2).max(200).optional(),
      shortName: z.string().max(40).nullable().optional(),
      board: z.enum(['CBSE', 'ICSE', 'WBBSE', 'STATE', 'IB', 'OTHER']).optional(),
      timezone: z.string().max(60).optional(),
      locale: z.enum(['en', 'bn', 'hi']).optional(),
      address: z.record(z.string(), z.string().max(300)).optional(),
      contact: z.record(z.string(), z.string().max(200)).optional(),
      branding: z
        .object({
          logoKey: z.string().max(300).optional(),
          accent: z
            .string()
            .regex(/^#[0-9a-fA-F]{6}$/)
            .optional(),
        })
        .optional(),
      settings: z.record(z.string(), z.unknown()).optional(),
      modules: z.partialRecord(z.enum(MODULE_KEYS), z.boolean()).optional(),
    })
    .parse(await c.req.json());
  const row = await withTenant(c.get('deps').db, tenantCtx(c), async (tx) => {
    const before = (await tx.select().from(schema.school).for('update').limit(1))[0]!;
    const merged = {
      ...body,
      ...(body.settings ? { settings: { ...before.settings, ...body.settings } } : {}),
      ...(body.modules ? { modules: { ...before.modules, ...body.modules } } : {}),
    };
    const [after] = await tx
      .update(schema.school)
      .set(merged)
      .where(eq(schema.school.id, before.id))
      .returning();
    await audit(tx, c, { action: 'update', entity: 'school', entityId: before.id, before, after });
    return after;
  });
  await bumpSettings(c);
  return c.json(row);
});

const S = 'settings.view' as const;
const U = 'settings.update' as const;
const crud = { view: S, create: U, update: U, delete: U } as const;

settingsRoutes.route(
  '/branches',
  resource({
    entity: 'branch',
    table: schema.branch,
    perms: crud,
    search: [schema.branch.name, schema.branch.code],
    sort: schema.branch.code,
    create: z.object({
      code: z.string().min(1).max(20),
      name: z.string().min(2).max(120),
      isMain: z.boolean().default(false),
      address: z.record(z.string(), z.string()).default({}),
    }),
    update: z.object({
      name: z.string().min(2).max(120).optional(),
      isMain: z.boolean().optional(),
      address: z.record(z.string(), z.string()).optional(),
    }),
  }),
);

const yearShape = z.object({
  name: z.string().regex(/^\d{4}-\d{2,4}$/),
  startsOn: date,
  endsOn: date,
  isCurrent: z.boolean().default(false),
  status: z.enum(['planned', 'open', 'closed']).default('open'),
});
settingsRoutes.route(
  '/academic-years',
  resource({
    entity: 'academic_year',
    table: schema.academicYear,
    perms: crud,
    sort: schema.academicYear.startsOn,
    create: yearShape.refine((y) => y.endsOn > y.startsOn, 'endsOn must be after startsOn'),
    update: yearShape.partial(),
    beforeWrite: async (tx, _c, v, existing) => {
      // Only one current year per school (also enforced by a partial unique index).
      if (v.isCurrent === true) {
        await tx
          .update(schema.academicYear)
          .set({ isCurrent: false })
          .where(
            and(
              eq(schema.academicYear.isCurrent, true),
              existing ? ne(schema.academicYear.id, String(existing.id)) : undefined,
            ),
          );
      }
    },
    afterWrite: bumpSettings,
  }),
);

settingsRoutes.route(
  '/terms',
  resource({
    entity: 'term',
    table: schema.term,
    perms: crud,
    filters: { academicYearId: schema.term.academicYearId },
    sort: schema.term.startsOn,
    create: z.object({
      academicYearId: z.uuid(),
      name: z.string().min(1).max(60),
      startsOn: date,
      endsOn: date,
      sort: z.number().int().default(0),
    }),
    update: z.object({
      name: z.string().min(1).max(60).optional(),
      startsOn: date.optional(),
      endsOn: date.optional(),
      sort: z.number().int().optional(),
    }),
  }),
);

settingsRoutes.route(
  '/classes',
  resource({
    entity: 'class',
    table: schema.klass,
    perms: { ...crud, view: 'academics.view' },
    filters: { branchId: schema.klass.branchId },
    sort: schema.klass.sort,
    search: [schema.klass.name],
    create: z.object({
      branchId: z.uuid(),
      name: z.string().min(1).max(40),
      gradeLevel: z.number().int().min(-3).max(14),
      stream: z.string().max(40).nullable().default(null),
      sort: z.number().int().default(0),
    }),
    update: z.object({
      name: z.string().min(1).max(40).optional(),
      gradeLevel: z.number().int().optional(),
      stream: z.string().max(40).nullable().optional(),
      sort: z.number().int().optional(),
    }),
    afterWrite: async (c) => invalidate(c.get('deps').kv, scopes.classList(tenantCtx(c).schoolId)),
  }),
);

settingsRoutes.route(
  '/sections',
  resource({
    entity: 'section',
    table: schema.section,
    perms: { ...crud, view: 'academics.view' },
    filters: {
      classId: schema.section.classId,
      academicYearId: schema.section.academicYearId,
      branchId: schema.section.branchId,
    },
    sort: schema.section.name,
    scopeWhere: (c, scope) => {
      const m = c.get('member')!;
      return scope === 'section' && m.sectionIds.length
        ? inArray(schema.section.id, m.sectionIds)
        : undefined;
    },
    create: z.object({
      branchId: z.uuid(),
      classId: z.uuid(),
      academicYearId: z.uuid(),
      name: z.string().min(1).max(20),
      capacity: z.number().int().min(1).max(200).default(40),
      room: z.string().max(40).nullable().default(null),
      classTeacherMembershipId: z.uuid().nullable().default(null),
      periodsPerDay: z.number().int().min(1).max(12).default(8),
    }),
    update: z.object({
      name: z.string().min(1).max(20).optional(),
      capacity: z.number().int().min(1).max(200).optional(),
      room: z.string().max(40).nullable().optional(),
      classTeacherMembershipId: z.uuid().nullable().optional(),
      periodsPerDay: z.number().int().min(1).max(12).optional(),
    }),
    afterWrite: async (c) => {
      await invalidate(c.get('deps').kv, scopes.classList(tenantCtx(c).schoolId));
      await invalidate(c.get('deps').kv, scopes.perms(tenantCtx(c).schoolId)); // class teacher changes scope
    },
  }),
);

settingsRoutes.route(
  '/subjects',
  resource({
    entity: 'subject',
    table: schema.subject,
    perms: { ...crud, view: 'academics.view' },
    search: [schema.subject.name, schema.subject.code],
    sort: schema.subject.code,
    create: z.object({
      code: z.string().min(1).max(20),
      name: z.string().min(2).max(80),
      kind: z.enum(['scholastic', 'co_scholastic', 'activity']).default('scholastic'),
      isElective: z.boolean().default(false),
    }),
    update: z.object({
      name: z.string().min(2).max(80).optional(),
      kind: z.enum(['scholastic', 'co_scholastic', 'activity']).optional(),
      isElective: z.boolean().optional(),
    }),
  }),
);

settingsRoutes.route(
  '/houses',
  resource({
    entity: 'house',
    table: schema.house,
    perms: crud,
    sort: schema.house.name,
    create: z.object({
      name: z.string().min(1).max(40),
      color: z.string().max(20).nullable().default(null),
    }),
    update: z.object({
      name: z.string().min(1).max(40).optional(),
      color: z.string().max(20).nullable().optional(),
    }),
  }),
);

const band = z.object({
  grade: z.string().min(1).max(5),
  min: z.number().min(0).max(100),
  max: z.number().min(0).max(100),
  point: z.number().optional(),
  remark: z.string().max(60).optional(),
});
const bandsValid = (bands: z.infer<typeof band>[]) => {
  const sorted = [...bands].sort((a, b) => a.min - b.min);
  return sorted.every((b, i) => b.min <= b.max && (i === 0 || b.min > sorted[i - 1]!.max));
};
settingsRoutes.route(
  '/grading-schemes',
  resource({
    entity: 'grading_scheme',
    table: schema.gradingScheme,
    perms: { ...crud, view: 'academics.view' },
    sort: schema.gradingScheme.name,
    create: z.object({
      name: z.string().min(2).max(60),
      board: z.string().max(20).nullable().default(null),
      bands: z.array(band).min(1).max(20).refine(bandsValid, 'Grade bands overlap'),
    }),
    update: z.object({
      name: z.string().min(2).max(60).optional(),
      bands: z.array(band).min(1).max(20).refine(bandsValid, 'Grade bands overlap').optional(),
    }),
  }),
);

settingsRoutes.route(
  '/holidays',
  resource({
    entity: 'holiday',
    table: schema.holiday,
    perms: { ...crud, view: 'events.view' },
    sort: schema.holiday.onDate,
    filters: { branchId: schema.holiday.branchId, kind: schema.holiday.kind },
    create: z.object({
      onDate: date,
      name: z.string().min(2).max(120),
      kind: z.enum(['holiday', 'event', 'exam', 'vacation']).default('holiday'),
      branchId: z.uuid().nullable().default(null),
    }),
    update: z.object({
      onDate: date.optional(),
      name: z.string().min(2).max(120).optional(),
      kind: z.enum(['holiday', 'event', 'exam', 'vacation']).optional(),
    }),
    afterWrite: bumpSettings,
  }),
);

/** Number series: prefixes/padding are editable; next_value is only advanced by the allocator. */
settingsRoutes.get('/number-series', requirePerm('settings.view', 'school'), async (c) => {
  const rows = await withTenant(
    c.get('deps').db,
    tenantCtx(c),
    (tx) => tx.select().from(schema.numberSeries),
    { readOnly: true },
  );
  return c.json({ items: rows });
});

settingsRoutes.put('/number-series', requirePerm('settings.update', 'school'), async (c) => {
  const body = z
    .object({
      branchId: z.uuid(),
      series: z.enum([
        'receipt',
        'admission',
        'tc',
        'enquiry',
        'application',
        'invoice',
        'refund',
        'voucher',
        'gatepass',
      ]),
      fiscalYear: z.string().regex(/^\d{4}-\d{2}$/),
      counterPrefix: z.string().max(8).default(''),
      prefix: z.string().max(20),
      pad: z.number().int().min(1).max(10),
      startAt: z.number().int().min(1).optional(),
    })
    .parse(await c.req.json());
  const row = await withTenant(c.get('deps').db, tenantCtx(c), async (tx) => {
    const key = and(
      eq(schema.numberSeries.branchId, body.branchId),
      eq(schema.numberSeries.series, body.series),
      eq(schema.numberSeries.fiscalYear, body.fiscalYear),
      eq(schema.numberSeries.counterPrefix, body.counterPrefix),
    );
    const existing = (
      await tx.select().from(schema.numberSeries).where(key).for('update').limit(1)
    )[0];
    if (existing && body.startAt && existing.nextValue > 1)
      throw badRequest('Series already in use; its counter cannot be reset');
    const [r] = existing
      ? await tx
          .update(schema.numberSeries)
          .set({
            prefix: body.prefix,
            pad: body.pad,
            ...(body.startAt ? { nextValue: body.startAt } : {}),
          })
          .where(key)
          .returning()
      : await tx
          .insert(schema.numberSeries)
          .values({
            schoolId: tenantCtx(c).schoolId,
            branchId: body.branchId,
            series: body.series,
            fiscalYear: body.fiscalYear,
            counterPrefix: body.counterPrefix,
            prefix: body.prefix,
            pad: body.pad,
            nextValue: body.startAt ?? 1,
          })
          .returning();
    await audit(tx, c, {
      action: existing ? 'update' : 'create',
      entity: 'number_series',
      entityId: `${body.series}:${body.fiscalYear}`,
      before: existing,
      after: r,
    });
    return r;
  });
  return c.json(row);
});
