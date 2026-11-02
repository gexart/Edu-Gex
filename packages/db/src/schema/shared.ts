import {
  bigint,
  boolean,
  date,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';

const ts = (name: string) => timestamp(name, { withTimezone: true, mode: 'date' });

export type Audience = {
  studentIds?: string[];
  guardianIds?: string[];
  membershipIds?: string[];
  sectionIds?: string[];
  classIds?: string[];
  roles?: string[];
  all?: boolean;
  /** For student-based audiences: also/only reach guardians, or the students themselves. */
  reach?: 'guardians' | 'students' | 'both';
};

export const notification = pgTable(
  'notification',
  {
    id: uuid('id').notNull(),
    schoolId: uuid('school_id').notNull(),
    createdAt: ts('created_at').notNull().defaultNow(),
    category: text('category').notNull(),
    templateKey: text('template_key').notNull(),
    vars: jsonb('vars').$type<Record<string, string>>().notNull().default({}),
    audience: jsonb('audience').$type<Audience>().notNull(),
    urgent: boolean('urgent').notNull().default(false),
    channels: text('channels').array(),
    status: text('status').notNull().default('queued'),
    dedupeKey: text('dedupe_key'),
    createdBy: uuid('created_by'),
    source: text('source'),
    ref: jsonb('ref'),
  },
  (t) => [primaryKey({ columns: [t.id, t.createdAt] })],
);

export const externalCharge = pgTable('external_charge', {
  id: uuid('id').primaryKey(),
  schoolId: uuid('school_id').notNull(),
  studentId: uuid('student_id').notNull(),
  source: text('source').notNull(),
  refId: uuid('ref_id'),
  feeHeadCode: text('fee_head_code').notNull(),
  description: text('description').notNull(),
  amountPaise: bigint('amount_paise', { mode: 'number' }).notNull(),
  period: text('period'),
  dueOn: date('due_on'),
  status: text('status').notNull().default('pending'),
  billedDemandId: uuid('billed_demand_id'),
  createdAt: ts('created_at').notNull().defaultNow(),
});
