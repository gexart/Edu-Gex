import { bigint, boolean, date, integer, jsonb, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';

const ts = (name: string) => timestamp(name, { withTimezone: true, mode: 'date' });

export const platformPlan = pgTable('platform_plan', {
  key: text('key').primaryKey(),
  name: text('name').notNull(),
  maxStudents: integer('max_students'),
  pricePaisePerStudentYear: bigint('price_paise_per_student_year', { mode: 'number' }).notNull().default(0),
  modules: jsonb('modules').$type<Record<string, boolean>>().notNull().default({}),
  createdAt: ts('created_at').notNull().defaultNow(),
});

export const platformSubscription = pgTable('platform_subscription', {
  schoolId: uuid('school_id').primaryKey(),
  planKey: text('plan_key').notNull(),
  startsOn: date('starts_on').notNull(),
  endsOn: date('ends_on'),
  billingContact: jsonb('billing_contact').$type<Record<string, string>>().notNull().default({}),
  status: text('status').notNull().default('active'),
  updatedAt: ts('updated_at').notNull().defaultNow(),
});

export const featureFlag = pgTable('feature_flag', {
  key: text('key').notNull(),
  schoolId: uuid('school_id'),
  enabled: boolean('enabled').notNull(),
  note: text('note'),
  updatedBy: text('updated_by').notNull(),
  updatedAt: ts('updated_at').notNull().defaultNow(),
});

export const platformAnnouncement = pgTable('platform_announcement', {
  id: uuid('id').primaryKey(),
  title: text('title').notNull(),
  body: text('body').notNull(),
  audience: text('audience').notNull().default('all'),
  schoolId: uuid('school_id'),
  startsAt: ts('starts_at').notNull(),
  endsAt: ts('ends_at'),
  createdBy: text('created_by').notNull(),
  createdAt: ts('created_at').notNull().defaultNow(),
});

export const supportTicket = pgTable('support_ticket', {
  id: uuid('id').primaryKey(),
  schoolId: uuid('school_id').notNull(),
  subject: text('subject').notNull(),
  body: text('body').notNull(),
  status: text('status').notNull().default('open'),
  priority: text('priority').notNull().default('normal'),
  createdByMembership: uuid('created_by_membership'),
  assignee: text('assignee'),
  createdAt: ts('created_at').notNull().defaultNow(),
  updatedAt: ts('updated_at').notNull().defaultNow(),
});

export const supportTicketMessage = pgTable('support_ticket_message', {
  id: uuid('id').primaryKey(),
  ticketId: uuid('ticket_id').notNull(),
  author: text('author').notNull(),
  fromPlatform: boolean('from_platform').notNull().default(false),
  body: text('body').notNull(),
  createdAt: ts('created_at').notNull().defaultNow(),
});

export const impersonation = pgTable('impersonation', {
  id: uuid('id').primaryKey(),
  platformUserId: text('platform_user_id').notNull(),
  schoolId: uuid('school_id').notNull(),
  targetUserId: text('target_user_id').notNull(),
  reason: text('reason').notNull(),
  sessionId: text('session_id').notNull(),
  startedAt: ts('started_at').notNull().defaultNow(),
  expiresAt: ts('expires_at').notNull(),
  endedAt: ts('ended_at'),
});
