import { Hono } from 'hono';
import { eq, and, desc, asc, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/d1';
import {
  NoticePublishSchema,
  MessageSendSchema,
  PtmSlotCreateSchema,
  PtmSlotBookSchema,
  EventCreateSchema,
  EventRsvpSchema,
} from '@edugex/shared';
import {
  notices,
  noticeReads,
  messages,
  ptmSlots,
  events,
  eventRsvps,
  notifications,
  staff,
  users,
} from '../db/schema.ts';
import { requireAuth, requirePermission } from '../middleware/auth.ts';
import { logAuditEvent } from '../middleware/audit.ts';
import { generateRandomHex } from '../auth/crypto.ts';
import type { AppEnv } from '../types.ts';

export const commsRouter = new Hono<AppEnv>();

commsRouter.use('*', requireAuth());

/**
 * GET /api/comms/notices
 */
commsRouter.get('/notices', requirePermission('comms', 'read'), async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);

  const items = await db
    .select({
      id: notices.id,
      title: notices.title,
      content: notices.content,
      audienceType: notices.audienceType,
      targetId: notices.targetId,
      priority: notices.priority,
      attachmentUrl: notices.attachmentUrl,
      publishedAt: notices.publishedAt,
      authorName: users.name,
    })
    .from(notices)
    .innerJoin(users, eq(notices.publishedByUserId, users.id))
    .where(eq(notices.schoolId, schoolId))
    .orderBy(desc(notices.publishedAt));

  const reads = await db
    .select({ noticeId: noticeReads.noticeId, count: sql<number>`count(*)` })
    .from(noticeReads)
    .where(eq(noticeReads.schoolId, schoolId))
    .groupBy(noticeReads.noticeId);

  const readMap = new Map(reads.map((r) => [r.noticeId, r.count]));

  const result = items.map((n) => ({
    ...n,
    readCount: readMap.get(n.id) || 0,
  }));

  return c.json(result);
});

/**
 * POST /api/comms/notices
 */
commsRouter.post('/notices', requirePermission('comms', 'create'), async (c) => {
  const schoolId = c.get('schoolId');
  const session = c.get('session');
  const body = await c.req.json();
  const parsed = NoticePublishSchema.safeParse(body);

  if (!parsed.success) {
    return c.json({ error: 'Validation failed', details: parsed.error.issues }, 400);
  }

  const db = drizzle(c.env.DB);
  const id = `not_${Date.now()}_${generateRandomHex(3)}`;
  const now = new Date().toISOString();

  await db.insert(notices).values({
    id,
    schoolId,
    title: parsed.data.title,
    content: parsed.data.content,
    audienceType: parsed.data.audienceType,
    targetId: parsed.data.targetId ?? null,
    priority: parsed.data.priority,
    attachmentUrl: parsed.data.attachmentUrl ?? null,
    publishedAt: now,
    publishedByUserId: session.userId,
  });

  await logAuditEvent(c, {
    action: 'publish_notice',
    resource: 'comms',
    resourceId: id,
    newValues: parsed.data,
  });

  return c.json({ success: true, id }, 201);
});

/**
 * POST /api/comms/notices/:id/read
 */
commsRouter.post('/notices/:id/read', async (c) => {
  const schoolId = c.get('schoolId');
  const session = c.get('session');
  const noticeId = c.req.param('id');
  const db = drizzle(c.env.DB);

  const existing = await db
    .select({ id: noticeReads.id })
    .from(noticeReads)
    .where(
      and(
        eq(noticeReads.schoolId, schoolId),
        eq(noticeReads.noticeId, noticeId),
        eq(noticeReads.userId, session.userId)
      )
    )
    .get();

  if (!existing) {
    const id = `rd_${Date.now()}_${generateRandomHex(3)}`;
    await db.insert(noticeReads).values({
      id,
      schoolId,
      noticeId,
      userId: session.userId,
      readAt: new Date().toISOString(),
    });
  }

  return c.json({ success: true });
});

/**
 * GET /api/comms/messages
 */
commsRouter.get('/messages', requirePermission('comms', 'read'), async (c) => {
  const schoolId = c.get('schoolId');
  const session = c.get('session');
  const threadId = c.req.query('threadId');
  const db = drizzle(c.env.DB);

  const whereConditions = [eq(messages.schoolId, schoolId)];
  if (threadId) {
    whereConditions.push(eq(messages.threadId, threadId));
  } else {
    whereConditions.push(
      sql`(${messages.senderUserId} = ${session.userId} OR ${messages.recipientUserId} = ${session.userId})`
    );
  }

  const items = await db
    .select({
      id: messages.id,
      threadId: messages.threadId,
      senderUserId: messages.senderUserId,
      recipientUserId: messages.recipientUserId,
      studentId: messages.studentId,
      body: messages.body,
      sentAt: messages.sentAt,
      isRead: messages.isRead,
      senderName: users.name,
    })
    .from(messages)
    .innerJoin(users, eq(messages.senderUserId, users.id))
    .where(and(...whereConditions))
    .orderBy(asc(messages.sentAt));

  return c.json(items);
});

/**
 * POST /api/comms/messages
 */
commsRouter.post('/messages', async (c) => {
  const schoolId = c.get('schoolId');
  const session = c.get('session');
  const body = await c.req.json();
  const parsed = MessageSendSchema.safeParse(body);

  if (!parsed.success) {
    return c.json({ error: 'Validation failed', details: parsed.error.issues }, 400);
  }

  const db = drizzle(c.env.DB);
  const threadId =
    parsed.data.threadId ||
    `th_${[session.userId, parsed.data.recipientUserId].sort().join('_')}`;
  const id = `msg_${Date.now()}_${generateRandomHex(3)}`;

  await db.insert(messages).values({
    id,
    schoolId,
    threadId,
    senderUserId: session.userId,
    recipientUserId: parsed.data.recipientUserId,
    studentId: parsed.data.studentId ?? null,
    body: parsed.data.body,
    sentAt: new Date().toISOString(),
    isRead: false,
  });

  return c.json({ success: true, id, threadId }, 201);
});

/**
 * GET /api/comms/ptm
 */
commsRouter.get('/ptm', requirePermission('comms', 'read'), async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);

  const items = await db
    .select({
      id: ptmSlots.id,
      teacherId: ptmSlots.teacherId,
      date: ptmSlots.date,
      startTime: ptmSlots.startTime,
      endTime: ptmSlots.endTime,
      studentId: ptmSlots.studentId,
      parentUserId: ptmSlots.parentUserId,
      status: ptmSlots.status,
      meetingMode: ptmSlots.meetingMode,
      notes: ptmSlots.notes,
      teacherFirstName: staff.firstName,
      teacherLastName: staff.lastName,
    })
    .from(ptmSlots)
    .innerJoin(staff, eq(ptmSlots.teacherId, staff.id))
    .where(eq(ptmSlots.schoolId, schoolId))
    .orderBy(asc(ptmSlots.date), asc(ptmSlots.startTime));

  return c.json(items);
});

/**
 * POST /api/comms/ptm
 */
commsRouter.post('/ptm', requirePermission('comms', 'create'), async (c) => {
  const schoolId = c.get('schoolId');
  const body = await c.req.json();
  const parsed = PtmSlotCreateSchema.safeParse(body);

  if (!parsed.success) {
    return c.json({ error: 'Validation failed', details: parsed.error.issues }, 400);
  }

  const db = drizzle(c.env.DB);
  const id = `ptm_${Date.now()}_${generateRandomHex(3)}`;

  await db.insert(ptmSlots).values({
    id,
    schoolId,
    teacherId: parsed.data.teacherId,
    date: parsed.data.date,
    startTime: parsed.data.startTime,
    endTime: parsed.data.endTime,
    status: 'open',
    meetingMode: parsed.data.meetingMode,
    notes: parsed.data.notes ?? null,
  });

  return c.json({ success: true, id }, 201);
});

/**
 * POST /api/comms/ptm/:id/book
 * Parent books a PTM slot
 */
commsRouter.post('/ptm/:id/book', async (c) => {
  const schoolId = c.get('schoolId');
  const session = c.get('session');
  const slotId = c.req.param('id');
  const body = await c.req.json();
  const parsed = PtmSlotBookSchema.safeParse(body);

  if (!parsed.success) {
    return c.json({ error: 'Validation failed' }, 400);
  }

  const db = drizzle(c.env.DB);
  const slot = await db
    .select()
    .from(ptmSlots)
    .where(and(eq(ptmSlots.schoolId, schoolId), eq(ptmSlots.id, slotId)))
    .get();

  if (!slot || slot.status !== 'open') {
    return c.json({ error: 'Slot is not available' }, 400);
  }

  await db
    .update(ptmSlots)
    .set({
      status: 'booked',
      parentUserId: session.userId,
      studentId: parsed.data.studentId,
      notes: parsed.data.notes ?? slot.notes,
    })
    .where(eq(ptmSlots.id, slotId));

  return c.json({ success: true });
});

/**
 * GET /api/comms/events
 */
commsRouter.get('/events', requirePermission('comms', 'read'), async (c) => {
  const schoolId = c.get('schoolId');
  const session = c.get('session');
  const db = drizzle(c.env.DB);

  const items = await db
    .select()
    .from(events)
    .where(eq(events.schoolId, schoolId))
    .orderBy(asc(events.startDate));

  const rsvps = await db
    .select()
    .from(eventRsvps)
    .where(and(eq(eventRsvps.schoolId, schoolId), eq(eventRsvps.userId, session.userId)));

  const rsvpMap = new Map(rsvps.map((r) => [r.eventId, r.status]));

  const result = items.map((ev) => ({
    ...ev,
    myRsvp: rsvpMap.get(ev.id) || 'none',
  }));

  return c.json(result);
});

/**
 * POST /api/comms/events
 */
commsRouter.post('/events', requirePermission('comms', 'create'), async (c) => {
  const schoolId = c.get('schoolId');
  const body = await c.req.json();
  const parsed = EventCreateSchema.safeParse(body);

  if (!parsed.success) {
    return c.json({ error: 'Validation failed', details: parsed.error.issues }, 400);
  }

  const db = drizzle(c.env.DB);
  const id = `ev_${Date.now()}_${generateRandomHex(3)}`;

  await db.insert(events).values({
    id,
    schoolId,
    title: parsed.data.title,
    description: parsed.data.description ?? null,
    startDate: parsed.data.startDate,
    endDate: parsed.data.endDate,
    location: parsed.data.location ?? null,
    targetAudience: parsed.data.targetAudience,
    rsvpEnabled: parsed.data.rsvpEnabled,
    createdAt: new Date().toISOString(),
  });

  return c.json({ success: true, id }, 201);
});

/**
 * POST /api/comms/events/:id/rsvp
 */
commsRouter.post('/events/:id/rsvp', async (c) => {
  const schoolId = c.get('schoolId');
  const session = c.get('session');
  const eventId = c.req.param('id');
  const body = await c.req.json();
  const parsed = EventRsvpSchema.safeParse(body);

  if (!parsed.success) {
    return c.json({ error: 'Validation failed' }, 400);
  }

  const db = drizzle(c.env.DB);
  const existing = await db
    .select({ id: eventRsvps.id })
    .from(eventRsvps)
    .where(
      and(
        eq(eventRsvps.schoolId, schoolId),
        eq(eventRsvps.eventId, eventId),
        eq(eventRsvps.userId, session.userId)
      )
    )
    .get();

  const now = new Date().toISOString();
  if (existing) {
    await db
      .update(eventRsvps)
      .set({
        status: parsed.data.status,
        notes: parsed.data.notes ?? null,
        updatedAt: now,
      })
      .where(eq(eventRsvps.id, existing.id));
  } else {
    const id = `rsvp_${Date.now()}_${generateRandomHex(3)}`;
    await db.insert(eventRsvps).values({
      id,
      schoolId,
      eventId,
      userId: session.userId,
      status: parsed.data.status,
      notes: parsed.data.notes ?? null,
      updatedAt: now,
    });
  }

  return c.json({ success: true });
});

/**
 * GET /api/comms/notifications
 */
commsRouter.get('/notifications', requirePermission('comms', 'read'), async (c) => {
  const schoolId = c.get('schoolId');
  const session = c.get('session');
  const db = drizzle(c.env.DB);

  const items = await db
    .select()
    .from(notifications)
    .where(and(eq(notifications.schoolId, schoolId), eq(notifications.userId, session.userId)))
    .orderBy(desc(notifications.createdAt))
    .limit(20);

  return c.json(items);
});
