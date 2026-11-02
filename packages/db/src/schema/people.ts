import {
  bigint,
  boolean,
  date,
  integer,
  jsonb,
  numeric,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';

const ts = (name: string) => timestamp(name, { withTimezone: true, mode: 'date' });
const created = () => ts('created_at').notNull().defaultNow();
const updated = () => ts('updated_at').notNull().defaultNow();

export type Address = {
  line1?: string;
  line2?: string;
  city?: string;
  district?: string;
  state?: string;
  pincode?: string;
};

export const guardian = pgTable('guardian', {
  id: uuid('id').primaryKey(),
  schoolId: uuid('school_id').notNull(),
  name: text('name').notNull(),
  phone: text('phone'),
  phoneAlt: text('phone_alt'),
  email: text('email'),
  occupation: text('occupation'),
  qualification: text('qualification'),
  annualIncomeBand: text('annual_income_band'),
  address: jsonb('address').$type<Address>().notNull().default({}),
  aadhaarEnc: text('aadhaar_enc'),
  aadhaarBidx: text('aadhaar_bidx'),
  membershipId: uuid('membership_id'),
  createdAt: created(),
  updatedAt: updated(),
  deletedAt: ts('deleted_at'),
});

export const student = pgTable('student', {
  id: uuid('id').primaryKey(),
  schoolId: uuid('school_id').notNull(),
  branchId: uuid('branch_id').notNull(),
  admissionNo: text('admission_no').notNull(),
  firstName: text('first_name').notNull(),
  middleName: text('middle_name'),
  lastName: text('last_name'),
  nameSearch: text('name_search'),
  gender: text('gender').notNull(),
  dob: date('dob').notNull(),
  bloodGroup: text('blood_group'),
  category: text('category'),
  religion: text('religion'),
  motherTongue: text('mother_tongue'),
  nationality: text('nationality').notNull().default('Indian'),
  aadhaarEnc: text('aadhaar_enc'),
  aadhaarBidx: text('aadhaar_bidx'),
  apaarId: text('apaar_id'),
  pen: text('pen'),
  photoKey: text('photo_key'),
  address: jsonb('address').$type<Address>().notNull().default({}),
  previousSchool: jsonb('previous_school'),
  houseId: uuid('house_id'),
  admissionDate: date('admission_date').notNull(),
  status: text('status').notNull().default('active'),
  createdAt: created(),
  updatedAt: updated(),
  deletedAt: ts('deleted_at'),
});

export const studentGuardian = pgTable(
  'student_guardian',
  {
    schoolId: uuid('school_id').notNull(),
    studentId: uuid('student_id').notNull(),
    guardianId: uuid('guardian_id').notNull(),
    relation: text('relation').notNull(),
    isPrimary: boolean('is_primary').notNull().default(false),
    canPickup: boolean('can_pickup').notNull().default(true),
    receivesAlerts: boolean('receives_alerts').notNull().default(true),
  },
  (t) => [primaryKey({ columns: [t.studentId, t.guardianId] })],
);

export const enrolment = pgTable('enrolment', {
  id: uuid('id').primaryKey(),
  schoolId: uuid('school_id').notNull(),
  academicYearId: uuid('academic_year_id').notNull(),
  studentId: uuid('student_id').notNull(),
  classId: uuid('class_id').notNull(),
  sectionId: uuid('section_id').notNull(),
  rollNo: integer('roll_no'),
  status: text('status').notNull().default('active'),
  joinedOn: date('joined_on').notNull(),
  leftOn: date('left_on'),
  createdAt: created(),
  updatedAt: updated(),
});

export const studentSubject = pgTable(
  'student_subject',
  {
    schoolId: uuid('school_id').notNull(),
    enrolmentId: uuid('enrolment_id').notNull(),
    subjectId: uuid('subject_id').notNull(),
  },
  (t) => [primaryKey({ columns: [t.enrolmentId, t.subjectId] })],
);

export const studentDocument = pgTable('student_document', {
  id: uuid('id').primaryKey(),
  schoolId: uuid('school_id').notNull(),
  studentId: uuid('student_id').notNull(),
  kind: text('kind').notNull(),
  fileKey: text('file_key').notNull(),
  fileName: text('file_name').notNull(),
  contentType: text('content_type').notNull(),
  sizeBytes: integer('size_bytes').notNull(),
  verifiedBy: uuid('verified_by'),
  verifiedAt: ts('verified_at'),
  createdAt: created(),
  deletedAt: ts('deleted_at'),
});

export const medicalProfile = pgTable('medical_profile', {
  schoolId: uuid('school_id').notNull(),
  studentId: uuid('student_id').primaryKey(),
  bloodGroup: text('blood_group'),
  allergiesEnc: text('allergies_enc'),
  conditionsEnc: text('conditions_enc'),
  medicationsEnc: text('medications_enc'),
  doctor: jsonb('doctor'),
  emergencyContact: jsonb('emergency_contact'),
  updatedAt: updated(),
  updatedBy: uuid('updated_by'),
});

export const studentTimeline = pgTable(
  'student_timeline',
  {
    id: uuid('id').notNull(),
    schoolId: uuid('school_id').notNull(),
    studentId: uuid('student_id').notNull(),
    at: ts('at').notNull().defaultNow(),
    kind: text('kind').notNull(),
    title: text('title').notNull(),
    ref: jsonb('ref'),
  },
  (t) => [primaryKey({ columns: [t.id, t.at] })],
);

export const transferCertificate = pgTable('transfer_certificate', {
  id: uuid('id').primaryKey(),
  schoolId: uuid('school_id').notNull(),
  studentId: uuid('student_id').notNull(),
  tcNo: text('tc_no'),
  status: text('status').notNull().default('draft'),
  issuedOn: date('issued_on'),
  leavingDate: date('leaving_date'),
  reason: text('reason'),
  conduct: text('conduct'),
  data: jsonb('data').$type<Record<string, unknown>>().notNull().default({}),
  fileKey: text('file_key'),
  approvedBy: uuid('approved_by'),
  createdAt: created(),
  updatedAt: updated(),
});

export const staff = pgTable('staff', {
  id: uuid('id').primaryKey(),
  schoolId: uuid('school_id').notNull(),
  branchId: uuid('branch_id').notNull(),
  employeeCode: text('employee_code').notNull(),
  firstName: text('first_name').notNull(),
  lastName: text('last_name'),
  nameSearch: text('name_search'),
  gender: text('gender'),
  dob: date('dob'),
  phone: text('phone'),
  email: text('email'),
  designation: text('designation').notNull(),
  department: text('department'),
  staffType: text('staff_type').notNull().default('teaching'),
  dateOfJoining: date('date_of_joining').notNull(),
  dateOfLeaving: date('date_of_leaving'),
  status: text('status').notNull().default('active'),
  panEnc: text('pan_enc'),
  panBidx: text('pan_bidx'),
  aadhaarEnc: text('aadhaar_enc'),
  aadhaarBidx: text('aadhaar_bidx'),
  bankEnc: text('bank_enc'),
  uan: text('uan'),
  esicNo: text('esic_no'),
  qualifications: jsonb('qualifications')
    .$type<{ degree: string; institute?: string; year?: number }[]>()
    .notNull()
    .default([]),
  experienceYears: numeric('experience_years', { precision: 4, scale: 1 }),
  photoKey: text('photo_key'),
  address: jsonb('address').$type<Address>().notNull().default({}),
  membershipId: uuid('membership_id'),
  createdAt: created(),
  updatedAt: updated(),
  deletedAt: ts('deleted_at'),
});

export const staffContract = pgTable('staff_contract', {
  id: uuid('id').primaryKey(),
  schoolId: uuid('school_id').notNull(),
  staffId: uuid('staff_id').notNull(),
  kind: text('kind').notNull(),
  startsOn: date('starts_on').notNull(),
  endsOn: date('ends_on'),
  ctcPaise: bigint('ctc_paise', { mode: 'number' }),
  notes: text('notes'),
  createdAt: created(),
});

export const staffDocument = pgTable('staff_document', {
  id: uuid('id').primaryKey(),
  schoolId: uuid('school_id').notNull(),
  staffId: uuid('staff_id').notNull(),
  kind: text('kind').notNull(),
  fileKey: text('file_key').notNull(),
  fileName: text('file_name').notNull(),
  contentType: text('content_type').notNull(),
  sizeBytes: integer('size_bytes').notNull(),
  createdAt: created(),
  deletedAt: ts('deleted_at'),
});

export const sectionSubject = pgTable('section_subject', {
  id: uuid('id').primaryKey(),
  schoolId: uuid('school_id').notNull(),
  academicYearId: uuid('academic_year_id').notNull(),
  sectionId: uuid('section_id').notNull(),
  subjectId: uuid('subject_id').notNull(),
  staffId: uuid('staff_id'),
  periodsPerWeek: integer('periods_per_week').notNull().default(5),
  isOptional: boolean('is_optional').notNull().default(false),
  createdAt: created(),
  updatedAt: updated(),
});
