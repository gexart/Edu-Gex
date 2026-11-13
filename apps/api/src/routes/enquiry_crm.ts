import { Hono } from 'hono';
import { eq, and, desc, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/d1';
import {
  admissionCrmLeads,
  admissionLeadActivities,
  classes,
  staff,
} from '../db/schema.ts';
import {
  calculateLeadConversionProbability,
  type LeadAttributes,
} from '@edugex/shared';
import { requireAuth } from '../middleware/auth.ts';
import { generateRandomHex } from '../auth/crypto.ts';
import type { AppEnv } from '../types.ts';

export const enquiryCrmRouter = new Hono<AppEnv>();

// ============================================================================
// 1. LEADS PIPELINE & DIRECTORY
// ============================================================================

enquiryCrmRouter.get('/leads', requireAuth, async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);
  const stage = c.req.query('stage');
  const source = c.req.query('source');

  const conditions = [eq(admissionCrmLeads.schoolId, schoolId)];
  if (stage && stage !== 'all') conditions.push(eq(admissionCrmLeads.stage, stage));
  if (source && source !== 'all') conditions.push(eq(admissionCrmLeads.source, source));

  const rows = await db
    .select({
      lead: admissionCrmLeads,
      className: classes.name,
      staffName: staff.firstName,
    })
    .from(admissionCrmLeads)
    .leftJoin(classes, eq(admissionCrmLeads.seekingClassId, classes.id))
    .leftJoin(staff, eq(admissionCrmLeads.assignedStaffId, staff.id))
    .where(and(...conditions))
    .orderBy(desc(admissionCrmLeads.createdAt));

  const items = rows.map((r) => {
    const daysSince = r.lead.lastContactedAt
      ? Math.floor((Date.now() - new Date(r.lead.lastContactedAt).getTime()) / (1000 * 60 * 60 * 24))
      : 30;

    const leadAttr: LeadAttributes = {
      source: (r.lead.source as LeadAttributes['source']) || 'website',
      hasCampusTourBooked: Boolean(r.lead.campusTourDate),
      activityCount: 3,
      daysSinceLastContact: daysSince,
      seekingClassGrade: 5,
      isReferral: r.lead.referralType === 'parent' || r.lead.referralType === 'staff',
    };

    const scoring = calculateLeadConversionProbability(leadAttr);

    return {
      ...r.lead,
      className: r.className,
      assignedStaffName: r.staffName,
      probability: scoring.probability,
      tier: scoring.tier,
      factors: scoring.factors,
    };
  });

  return c.json({ items });
});

enquiryCrmRouter.post('/leads', requireAuth, async (c) => {
  const schoolId = c.get('schoolId');
  const userId = c.get('userId');
  const db = drizzle(c.env.DB);
  const body = await c.req.json();
  const now = new Date().toISOString();

  if (!body.studentName || !body.parentName || !body.phone || !body.seekingClassId) {
    return c.json({ error: 'Student name, parent name, phone, and seeking class are required' }, 400);
  }

  const countRow = await db
    .select({ count: sql<number>`count(*)` })
    .from(admissionCrmLeads)
    .where(eq(admissionCrmLeads.schoolId, schoolId))
    .get();

  const seq = (countRow?.count || 0) + 1;
  const leadNumber = `LED-${new Date().getFullYear()}-${String(seq).padStart(4, '0')}`;
  const leadId = `lead_${generateRandomHex(8)}`;

  await db.insert(admissionCrmLeads).values({
    id: leadId,
    schoolId,
    leadNumber,
    studentName: body.studentName.trim(),
    parentName: body.parentName.trim(),
    phone: body.phone.trim(),
    email: body.email?.trim(),
    seekingClassId: body.seekingClassId,
    source: body.source || 'website',
    campaignTag: body.campaignTag,
    utmSource: body.utmSource,
    referralType: body.referralType || 'none',
    referrerName: body.referrerName,
    stage: 'new',
    assignedStaffId: body.assignedStaffId || userId,
    conversionProbability: 0.25,
    campusTourDate: body.campusTourDate,
    notes: body.notes,
    lastContactedAt: now,
    nextFollowUpDate: body.nextFollowUpDate,
    createdAt: now,
    updatedAt: now,
  });

  // Log activity
  await db.insert(admissionLeadActivities).values({
    id: `act_${generateRandomHex(8)}`,
    schoolId,
    leadId,
    staffId: userId,
    activityType: 'note',
    details: 'Initial lead captured and registered into CRM pipeline',
    outcome: 'New lead recorded',
    createdAt: now,
  });

  return c.json({ success: true, leadId, leadNumber });
});

enquiryCrmRouter.put('/leads/:id/stage', requireAuth, async (c) => {
  const schoolId = c.get('schoolId');
  const userId = c.get('userId');
  const id = c.req.param('id');
  const { stage, notes } = await c.req.json();
  const db = drizzle(c.env.DB);
  const now = new Date().toISOString();

  await db
    .update(admissionCrmLeads)
    .set({
      stage,
      notes: notes || undefined,
      lastContactedAt: now,
      updatedAt: now,
    })
    .where(and(eq(admissionCrmLeads.schoolId, schoolId), eq(admissionCrmLeads.id, id)));

  // Log stage transition activity
  await db.insert(admissionLeadActivities).values({
    id: `act_${generateRandomHex(8)}`,
    schoolId,
    leadId: id,
    staffId: userId,
    activityType: 'stage_change',
    details: `Pipeline stage updated to: ${stage}`,
    outcome: notes || 'Stage changed by counselor',
    createdAt: now,
  });

  return c.json({ message: 'Lead stage transitioned successfully' });
});

enquiryCrmRouter.post('/leads/:id/activities', requireAuth, async (c) => {
  const schoolId = c.get('schoolId');
  const userId = c.get('userId');
  const id = c.req.param('id');
  const { activityType, details, outcome, nextFollowUpDate } = await c.req.json();
  const db = drizzle(c.env.DB);
  const now = new Date().toISOString();

  await db.insert(admissionLeadActivities).values({
    id: `act_${generateRandomHex(8)}`,
    schoolId,
    leadId: id,
    staffId: userId,
    activityType: activityType || 'call',
    details: details || 'Follow-up discussion',
    outcome: outcome || 'Connected with parent',
    createdAt: now,
  });

  await db
    .update(admissionCrmLeads)
    .set({
      lastContactedAt: now,
      nextFollowUpDate: nextFollowUpDate || undefined,
      updatedAt: now,
    })
    .where(and(eq(admissionCrmLeads.schoolId, schoolId), eq(admissionCrmLeads.id, id)));

  return c.json({ message: 'Interaction activity recorded' });
});

enquiryCrmRouter.get('/leads/:id/activities', requireAuth, async (c) => {
  const schoolId = c.get('schoolId');
  const id = c.req.param('id');
  const db = drizzle(c.env.DB);

  const activities = await db
    .select({
      act: admissionLeadActivities,
      staffName: staff.firstName,
    })
    .from(admissionLeadActivities)
    .leftJoin(staff, eq(admissionLeadActivities.staffId, staff.id))
    .where(and(eq(admissionLeadActivities.schoolId, schoolId), eq(admissionLeadActivities.leadId, id)))
    .orderBy(desc(admissionLeadActivities.createdAt));

  return c.json({ activities });
});

// ============================================================================
// 2. ADMISSIONS FUNNEL METRICS & ANALYTICS
// ============================================================================

enquiryCrmRouter.get('/metrics', requireAuth, async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);

  const leads = await db.select().from(admissionCrmLeads).where(eq(admissionCrmLeads.schoolId, schoolId));

  const stageCounts: Record<string, number> = {
    new: 0,
    contacted: 0,
    campus_tour_booked: 0,
    application_started: 0,
    enrolled: 0,
    lost: 0,
  };

  const sourceCounts: Record<string, number> = {
    website: 0,
    qr_poster: 0,
    walk_in: 0,
    whatsapp: 0,
    referral: 0,
    campaign: 0,
  };

  for (const l of leads) {
    if (stageCounts[l.stage] !== undefined) {
      stageCounts[l.stage] = (stageCounts[l.stage] ?? 0) + 1;
    }
    if (sourceCounts[l.source] !== undefined) {
      sourceCounts[l.source] = (sourceCounts[l.source] ?? 0) + 1;
    }
  }

  const total = leads.length;
  const enrolledCount = stageCounts['enrolled'] ?? 0;
  const conversionRate = total > 0 ? Math.round((enrolledCount / total) * 1000) / 10 : 0;

  return c.json({
    metrics: {
      totalLeads: total,
      stageCounts,
      sourceCounts,
      conversionRate,
      targetAdmissions: 200,
      achievedAdmissions: stageCounts.enrolled,
    },
  });
});
