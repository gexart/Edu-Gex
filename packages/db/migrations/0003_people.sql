-- Phase 2 people core: students, guardians, enrolments, staff, subject-teacher mapping.
-- Sensitive identifiers are stored encrypted (*_enc) with a blind index (*_bidx) for lookup.

create table guardian (
  id uuid primary key,
  school_id uuid not null references school(id),
  name text not null,
  phone text,
  phone_alt text,
  email text,
  occupation text,
  qualification text,
  annual_income_band text,
  address jsonb not null default '{}',
  aadhaar_enc text,
  aadhaar_bidx text,
  membership_id uuid references membership(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index guardian_phone on guardian (school_id, phone) where deleted_at is null;
create index guardian_aadhaar on guardian (school_id, aadhaar_bidx) where aadhaar_bidx is not null;
create index guardian_name_trgm on guardian using gin (name gin_trgm_ops);
select enable_tenant_rls('guardian');

create table student (
  id uuid primary key,
  school_id uuid not null references school(id),
  branch_id uuid not null references branch(id),
  admission_no text not null,
  first_name text not null,
  middle_name text,
  last_name text,
  name_search text generated always as (lower(first_name || ' ' || coalesce(middle_name || ' ', '') || coalesce(last_name, ''))) stored,
  gender text not null check (gender in ('M', 'F', 'O')),
  dob date not null,
  blood_group text,
  category text check (category in ('GEN', 'OBC', 'SC', 'ST', 'EWS')),
  religion text,
  mother_tongue text,
  nationality text not null default 'Indian',
  aadhaar_enc text,
  aadhaar_bidx text,
  apaar_id text,
  pen text,
  photo_key text,
  address jsonb not null default '{}',
  previous_school jsonb,
  house_id uuid references house(id),
  admission_date date not null,
  status text not null default 'active' check (status in ('active', 'alumni', 'transferred', 'left', 'suspended')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (school_id, admission_no)
);
create index student_name_trgm on student using gin (name_search gin_trgm_ops);
create index student_status on student (school_id, status) where deleted_at is null;
create index student_aadhaar on student (school_id, aadhaar_bidx) where aadhaar_bidx is not null;
create index student_dup on student (school_id, dob, lower(first_name));
select enable_tenant_rls('student');

create table student_guardian (
  school_id uuid not null references school(id),
  student_id uuid not null references student(id) on delete cascade,
  guardian_id uuid not null references guardian(id),
  relation text not null check (relation in ('father', 'mother', 'guardian', 'grandparent', 'sibling', 'other')),
  is_primary boolean not null default false,
  can_pickup boolean not null default true,
  receives_alerts boolean not null default true,
  primary key (student_id, guardian_id)
);
create index student_guardian_guardian on student_guardian (school_id, guardian_id);
select enable_tenant_rls('student_guardian');

create table enrolment (
  id uuid primary key,
  school_id uuid not null references school(id),
  academic_year_id uuid not null references academic_year(id),
  student_id uuid not null references student(id),
  class_id uuid not null references class(id),
  section_id uuid not null references section(id),
  roll_no int,
  status text not null default 'active' check (status in ('active', 'promoted', 'detained', 'transferred', 'left', 'graduated')),
  joined_on date not null,
  left_on date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (school_id, academic_year_id, student_id)
);
create index enrolment_section on enrolment (school_id, section_id, roll_no) where status = 'active';
create index enrolment_student on enrolment (school_id, student_id);
select enable_tenant_rls('enrolment');

create table student_subject (
  school_id uuid not null references school(id),
  enrolment_id uuid not null references enrolment(id) on delete cascade,
  subject_id uuid not null references subject(id),
  primary key (enrolment_id, subject_id)
);
select enable_tenant_rls('student_subject');

create table student_document (
  id uuid primary key,
  school_id uuid not null references school(id),
  student_id uuid not null references student(id),
  kind text not null,
  file_key text not null,
  file_name text not null,
  content_type text not null,
  size_bytes int not null,
  verified_by uuid,
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index student_document_student on student_document (school_id, student_id);
select enable_tenant_rls('student_document');

-- Health data is encrypted and only readable with health.* permissions (DPDP purpose limitation).
create table medical_profile (
  school_id uuid not null references school(id),
  student_id uuid primary key references student(id),
  blood_group text,
  allergies_enc text,
  conditions_enc text,
  medications_enc text,
  doctor jsonb,
  emergency_contact jsonb,
  updated_at timestamptz not null default now(),
  updated_by uuid
);
select enable_tenant_rls('medical_profile');

create table student_timeline (
  id uuid not null,
  school_id uuid not null references school(id),
  student_id uuid not null,
  at timestamptz not null default now(),
  kind text not null,
  title text not null,
  ref jsonb,
  primary key (id, at)
) partition by range (at);
create index student_timeline_student on student_timeline (school_id, student_id, at desc);
create table student_timeline_default partition of student_timeline default;
select enable_tenant_rls('student_timeline');
insert into partition_policy (table_name, granularity, online_months) values ('student_timeline', 'year', 60)
  on conflict (table_name) do nothing;

create table transfer_certificate (
  id uuid primary key,
  school_id uuid not null references school(id),
  student_id uuid not null references student(id),
  tc_no text,
  status text not null default 'draft' check (status in ('draft', 'issued', 'cancelled')),
  issued_on date,
  leaving_date date,
  reason text,
  conduct text,
  data jsonb not null default '{}',
  file_key text,
  approved_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index transfer_certificate_no on transfer_certificate (school_id, tc_no) where tc_no is not null;
select enable_tenant_rls('transfer_certificate');

create table staff (
  id uuid primary key,
  school_id uuid not null references school(id),
  branch_id uuid not null references branch(id),
  employee_code text not null,
  first_name text not null,
  last_name text,
  name_search text generated always as (lower(first_name || ' ' || coalesce(last_name, ''))) stored,
  gender text check (gender in ('M', 'F', 'O')),
  dob date,
  phone text,
  email text,
  designation text not null,
  department text,
  staff_type text not null default 'teaching' check (staff_type in ('teaching', 'non_teaching', 'admin', 'support')),
  date_of_joining date not null,
  date_of_leaving date,
  status text not null default 'active' check (status in ('active', 'on_leave', 'resigned', 'terminated', 'retired')),
  pan_enc text,
  pan_bidx text,
  aadhaar_enc text,
  aadhaar_bidx text,
  bank_enc text,
  uan text,
  esic_no text,
  qualifications jsonb not null default '[]',
  experience_years numeric(4, 1),
  photo_key text,
  address jsonb not null default '{}',
  membership_id uuid references membership(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (school_id, employee_code)
);
create index staff_name_trgm on staff using gin (name_search gin_trgm_ops);
create index staff_status on staff (school_id, status) where deleted_at is null;
select enable_tenant_rls('staff');

create table staff_contract (
  id uuid primary key,
  school_id uuid not null references school(id),
  staff_id uuid not null references staff(id),
  kind text not null check (kind in ('permanent', 'probation', 'contract', 'part_time', 'guest')),
  starts_on date not null,
  ends_on date,
  ctc_paise bigint,
  notes text,
  created_at timestamptz not null default now()
);
create index staff_contract_staff on staff_contract (school_id, staff_id);
select enable_tenant_rls('staff_contract');

create table staff_document (
  id uuid primary key,
  school_id uuid not null references school(id),
  staff_id uuid not null references staff(id),
  kind text not null,
  file_key text not null,
  file_name text not null,
  content_type text not null,
  size_bytes int not null,
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index staff_document_staff on staff_document (school_id, staff_id);
select enable_tenant_rls('staff_document');

-- Which teacher teaches which subject to which section (drives section scope and workload).
create table section_subject (
  id uuid primary key,
  school_id uuid not null references school(id),
  academic_year_id uuid not null references academic_year(id),
  section_id uuid not null references section(id),
  subject_id uuid not null references subject(id),
  staff_id uuid references staff(id),
  periods_per_week int not null default 5 check (periods_per_week between 0 and 60),
  is_optional boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (school_id, section_id, subject_id)
);
create index section_subject_staff on section_subject (school_id, staff_id, academic_year_id);
select enable_tenant_rls('section_subject');

alter table membership add constraint membership_staff_fk foreign key (staff_id) references staff(id);
alter table membership add constraint membership_student_fk foreign key (student_id) references student(id);
alter table membership add constraint membership_guardian_fk foreign key (guardian_id) references guardian(id);
