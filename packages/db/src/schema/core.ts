import { sql } from 'drizzle-orm';
import {
  bigint,
  boolean,
  date,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';

const ts = (name: string) => timestamp(name, { withTimezone: true, mode: 'date' });
const created = () => ts('created_at').notNull().defaultNow();
const updated = () => ts('updated_at').notNull().defaultNow();

export const school = pgTable('school', {
  id: uuid('id').primaryKey(),
  schoolId: uuid('school_id').generatedAlwaysAs(sql`id`),
  slug: text('slug').notNull(),
  name: text('name').notNull(),
  shortName: text('short_name'),
  board: text('board').notNull().default('CBSE'),
  timezone: text('timezone').notNull().default('Asia/Kolkata'),
  locale: text('locale').notNull().default('en'),
  status: text('status').notNull().default('active'),
  plan: text('plan').notNull().default('standard'),
  address: jsonb('address').notNull().default({}),
  contact: jsonb('contact').notNull().default({}),
  branding: jsonb('branding').$type<{ logoKey?: string; accent?: string }>().notNull().default({}),
  settings: jsonb('settings').$type<Record<string, unknown>>().notNull().default({}),
  modules: jsonb('modules').$type<Record<string, boolean>>().notNull().default({}),
  createdAt: created(),
  updatedAt: updated(),
});

export const branch = pgTable('branch', {
  id: uuid('id').primaryKey(),
  schoolId: uuid('school_id').notNull(),
  code: text('code').notNull(),
  name: text('name').notNull(),
  address: jsonb('address').notNull().default({}),
  isMain: boolean('is_main').notNull().default(false),
  createdAt: created(),
  updatedAt: updated(),
  deletedAt: ts('deleted_at'),
});

export const academicYear = pgTable('academic_year', {
  id: uuid('id').primaryKey(),
  schoolId: uuid('school_id').notNull(),
  name: text('name').notNull(),
  startsOn: date('starts_on').notNull(),
  endsOn: date('ends_on').notNull(),
  isCurrent: boolean('is_current').notNull().default(false),
  status: text('status').notNull().default('open'),
  createdAt: created(),
  updatedAt: updated(),
});

export const term = pgTable('term', {
  id: uuid('id').primaryKey(),
  schoolId: uuid('school_id').notNull(),
  academicYearId: uuid('academic_year_id').notNull(),
  name: text('name').notNull(),
  startsOn: date('starts_on').notNull(),
  endsOn: date('ends_on').notNull(),
  sort: integer('sort').notNull().default(0),
  createdAt: created(),
  updatedAt: updated(),
});

export const klass = pgTable('class', {
  id: uuid('id').primaryKey(),
  schoolId: uuid('school_id').notNull(),
  branchId: uuid('branch_id').notNull(),
  name: text('name').notNull(),
  gradeLevel: integer('grade_level').notNull(),
  stream: text('stream'),
  sort: integer('sort').notNull().default(0),
  createdAt: created(),
  updatedAt: updated(),
  deletedAt: ts('deleted_at'),
});

export const section = pgTable('section', {
  id: uuid('id').primaryKey(),
  schoolId: uuid('school_id').notNull(),
  branchId: uuid('branch_id').notNull(),
  classId: uuid('class_id').notNull(),
  academicYearId: uuid('academic_year_id').notNull(),
  name: text('name').notNull(),
  capacity: integer('capacity').notNull().default(40),
  room: text('room'),
  classTeacherMembershipId: uuid('class_teacher_membership_id'),
  periodsPerDay: integer('periods_per_day').notNull().default(8),
  createdAt: created(),
  updatedAt: updated(),
  deletedAt: ts('deleted_at'),
});

export const subject = pgTable('subject', {
  id: uuid('id').primaryKey(),
  schoolId: uuid('school_id').notNull(),
  code: text('code').notNull(),
  name: text('name').notNull(),
  kind: text('kind').notNull().default('scholastic'),
  isElective: boolean('is_elective').notNull().default(false),
  createdAt: created(),
  updatedAt: updated(),
  deletedAt: ts('deleted_at'),
});

export const house = pgTable('house', {
  id: uuid('id').primaryKey(),
  schoolId: uuid('school_id').notNull(),
  name: text('name').notNull(),
  color: text('color'),
  createdAt: created(),
});

export type GradeBand = {
  grade: string;
  min: number;
  max: number;
  point?: number;
  remark?: string;
};

export const gradingScheme = pgTable('grading_scheme', {
  id: uuid('id').primaryKey(),
  schoolId: uuid('school_id').notNull(),
  name: text('name').notNull(),
  board: text('board'),
  bands: jsonb('bands').$type<GradeBand[]>().notNull(),
  createdAt: created(),
  updatedAt: updated(),
});

export const holiday = pgTable('holiday', {
  id: uuid('id').primaryKey(),
  schoolId: uuid('school_id').notNull(),
  branchId: uuid('branch_id'),
  onDate: date('on_date').notNull(),
  name: text('name').notNull(),
  kind: text('kind').notNull().default('holiday'),
  createdAt: created(),
});

export const numberSeries = pgTable(
  'number_series',
  {
    schoolId: uuid('school_id').notNull(),
    branchId: uuid('branch_id').notNull(),
    series: text('series').notNull(),
    fiscalYear: text('fiscal_year').notNull(),
    counterPrefix: text('counter_prefix').notNull().default(''),
    prefix: text('prefix').notNull().default(''),
    pad: integer('pad').notNull().default(5),
    nextValue: bigint('next_value', { mode: 'number' }).notNull().default(1),
    updatedAt: updated(),
  },
  (t) => [
    primaryKey({ columns: [t.schoolId, t.branchId, t.series, t.fiscalYear, t.counterPrefix] }),
  ],
);

// --- identity (Better Auth) ---
export const authUser = pgTable('auth_user', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull(),
  emailVerified: boolean('email_verified').notNull().default(false),
  image: text('image'),
  phoneNumber: text('phone_number'),
  phoneNumberVerified: boolean('phone_number_verified').notNull().default(false),
  username: text('username'),
  displayUsername: text('display_username'),
  twoFactorEnabled: boolean('two_factor_enabled').notNull().default(false),
  isPlatformAdmin: boolean('is_platform_admin').notNull().default(false),
  role: text('role'),
  banned: boolean('banned').default(false),
  banReason: text('ban_reason'),
  banExpires: ts('ban_expires'),
  locale: text('locale').notNull().default('en'),
  createdAt: created(),
  updatedAt: updated(),
});

export const authSession = pgTable('auth_session', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull(),
  token: text('token').notNull(),
  expiresAt: ts('expires_at').notNull(),
  ipAddress: text('ip_address'),
  userAgent: text('user_agent'),
  activeSchoolId: uuid('active_school_id'),
  impersonatedBy: text('impersonated_by'),
  createdAt: created(),
  updatedAt: updated(),
});

export const authAccount = pgTable('auth_account', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull(),
  accountId: text('account_id').notNull(),
  providerId: text('provider_id').notNull(),
  accessToken: text('access_token'),
  refreshToken: text('refresh_token'),
  idToken: text('id_token'),
  accessTokenExpiresAt: ts('access_token_expires_at'),
  refreshTokenExpiresAt: ts('refresh_token_expires_at'),
  scope: text('scope'),
  password: text('password'),
  createdAt: created(),
  updatedAt: updated(),
});

export const authVerification = pgTable('auth_verification', {
  id: text('id').primaryKey(),
  identifier: text('identifier').notNull(),
  value: text('value').notNull(),
  expiresAt: ts('expires_at').notNull(),
  createdAt: created(),
  updatedAt: updated(),
});

export const authTwoFactor = pgTable('auth_two_factor', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull(),
  secret: text('secret').notNull(),
  backupCodes: text('backup_codes').notNull(),
  verified: boolean('verified').default(true),
  failedVerificationCount: integer('failed_verification_count').default(0),
  lockedUntil: ts('locked_until'),
});

// --- RBAC ---
export const role = pgTable('role', {
  id: uuid('id').primaryKey(),
  schoolId: uuid('school_id').notNull(),
  key: text('key').notNull(),
  name: text('name').notNull(),
  isSystem: boolean('is_system').notNull().default(false),
  baseRole: text('base_role'),
  grants: jsonb('grants').$type<{ perm: string; scope: string }[]>().notNull().default([]),
  requiresMfa: boolean('requires_mfa').notNull().default(false),
  createdAt: created(),
  updatedAt: updated(),
});

export const membership = pgTable('membership', {
  id: uuid('id').primaryKey(),
  schoolId: uuid('school_id').notNull(),
  userId: text('user_id').notNull(),
  displayName: text('display_name').notNull(),
  status: text('status').notNull().default('active'),
  staffId: uuid('staff_id'),
  studentId: uuid('student_id'),
  guardianId: uuid('guardian_id'),
  permsVersion: integer('perms_version').notNull().default(1),
  lastSeenAt: ts('last_seen_at'),
  createdAt: created(),
  updatedAt: updated(),
});

export const membershipRole = pgTable(
  'membership_role',
  {
    schoolId: uuid('school_id').notNull(),
    membershipId: uuid('membership_id').notNull(),
    roleId: uuid('role_id').notNull(),
    branchId: uuid('branch_id'),
    createdAt: created(),
  },
  (t) => [primaryKey({ columns: [t.membershipId, t.roleId] })],
);

export const permissionOverride = pgTable(
  'permission_override',
  {
    schoolId: uuid('school_id').notNull(),
    membershipId: uuid('membership_id').notNull(),
    perm: text('perm').notNull(),
    scope: text('scope').notNull().default('school'),
    effect: text('effect').notNull(),
    reason: text('reason'),
    createdAt: created(),
  },
  (t) => [primaryKey({ columns: [t.membershipId, t.perm] })],
);

// --- audit ---
export const auditLog = pgTable(
  'audit_log',
  {
    id: uuid('id').notNull(),
    schoolId: uuid('school_id'),
    at: ts('at').notNull().defaultNow(),
    actorUserId: text('actor_user_id'),
    actorMembershipId: uuid('actor_membership_id'),
    impersonatorUserId: text('impersonator_user_id'),
    action: text('action').notNull(),
    entity: text('entity').notNull(),
    entityId: text('entity_id'),
    before: jsonb('before'),
    after: jsonb('after'),
    ip: text('ip'),
    userAgent: text('user_agent'),
    requestId: text('request_id'),
  },
  (t) => [primaryKey({ columns: [t.id, t.at] })],
);

// --- jobs ---
export const job = pgTable('job', {
  id: uuid('id').primaryKey(),
  schoolId: uuid('school_id').notNull(),
  kind: text('kind').notNull(),
  status: text('status').notNull().default('queued'),
  total: integer('total').notNull().default(0),
  done: integer('done').notNull().default(0),
  failed: integer('failed').notNull().default(0),
  params: jsonb('params').$type<Record<string, unknown>>().notNull().default({}),
  result: jsonb('result'),
  error: text('error'),
  createdBy: uuid('created_by'),
  createdAt: created(),
  updatedAt: updated(),
  finishedAt: ts('finished_at'),
});

export const jobChunk = pgTable(
  'job_chunk',
  {
    jobId: uuid('job_id').notNull(),
    schoolId: uuid('school_id').notNull(),
    idx: integer('idx').notNull(),
    status: text('status').notNull().default('queued'),
    items: integer('items').notNull().default(0),
    attempts: integer('attempts').notNull().default(0),
    error: text('error'),
    updatedAt: updated(),
  },
  (t) => [primaryKey({ columns: [t.jobId, t.idx] })],
);

export const outbox = pgTable('outbox', {
  id: bigint('id', { mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
  schoolId: uuid('school_id').notNull(),
  topic: text('topic').notNull(),
  payload: jsonb('payload').notNull(),
  createdAt: created(),
  sentAt: ts('sent_at'),
});

export const idempotencyKey = pgTable(
  'idempotency_key',
  {
    schoolId: uuid('school_id').notNull(),
    key: text('key').notNull(),
    scope: text('scope').notNull(),
    response: jsonb('response'),
    createdAt: created(),
  },
  (t) => [primaryKey({ columns: [t.schoolId, t.scope, t.key] })],
);
