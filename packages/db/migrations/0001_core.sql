-- EduGex core schema: roles, tenancy helpers, identity, RBAC, audit, jobs, outbox, settings.
-- Hand-written; Drizzle schema in src/schema mirrors it (checked by schema-drift.test.ts).

create extension if not exists pg_trgm;

-- ---------------------------------------------------------------------------
-- Database roles
--   edugex_api      LOGIN role used by Workers via Hyperdrive. NOINHERIT: it holds no table
--                   privileges itself, so every query outside withTenant()/withPlatform() fails.
--   edugex_app      tenant role; all tenant tables are RLS-filtered by app.school_id.
--   edugex_platform cross-tenant role for the Super Admin console and platform crons.
-- Passwords are set out-of-band (docs/DEPLOY.md), never in migrations.
-- ---------------------------------------------------------------------------
do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'edugex_app') then
    create role edugex_app nologin;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'edugex_platform') then
    create role edugex_platform nologin;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'edugex_api') then
    create role edugex_api nologin noinherit;
  end if;
end $$;
grant edugex_app to edugex_api;
grant edugex_platform to edugex_api;

-- ---------------------------------------------------------------------------
-- Tenancy helpers
-- ---------------------------------------------------------------------------
create or replace function app_school_id() returns uuid
  language sql stable as $$ select nullif(current_setting('app.school_id', true), '')::uuid $$;

create or replace function app_user_id() returns uuid
  language sql stable as $$ select nullif(current_setting('app.user_id', true), '')::uuid $$;

create or replace function app_is_platform() returns boolean
  language sql stable as $$ select current_user = 'edugex_platform' $$;

-- Enable RLS + the standard tenant policy + grants on a tenant table.
create or replace function enable_tenant_rls(tbl regclass, read_only boolean default false) returns void
  language plpgsql as $$
begin
  execute format('alter table %s enable row level security', tbl);
  execute format('alter table %s force row level security', tbl);
  execute format('drop policy if exists tenant_isolation on %s', tbl);
  execute format(
    'create policy tenant_isolation on %s using (school_id = app_school_id() or app_is_platform()) '
    'with check (school_id = app_school_id() or app_is_platform())', tbl);
  if read_only then
    execute format('grant select, insert on %s to edugex_app, edugex_platform', tbl);
  else
    execute format('grant select, insert, update, delete on %s to edugex_app, edugex_platform', tbl);
  end if;
end $$;

-- Create monthly partitions [from_month, from_month + months) for a range-partitioned table.
create or replace function ensure_monthly_partitions(parent regclass, from_month date, months int)
  returns int language plpgsql as $$
declare
  i int; start_d date; end_d date; part text; created int := 0;
begin
  for i in 0 .. months - 1 loop
    start_d := (date_trunc('month', from_month) + make_interval(months => i))::date;
    end_d := (start_d + interval '1 month')::date;
    part := format('%s_y%sm%s', parent::text, to_char(start_d, 'YYYY'), to_char(start_d, 'MM'));
    if to_regclass(part) is null then
      execute format('create table %I partition of %s for values from (%L) to (%L)', part, parent, start_d, end_d);
      created := created + 1;
    end if;
  end loop;
  return created;
end $$;

create or replace function ensure_yearly_partitions(parent regclass, from_year int, years int)
  returns int language plpgsql as $$
declare
  y int; part text; created int := 0;
begin
  for y in from_year .. from_year + years - 1 loop
    part := format('%s_y%s', parent::text, y);
    if to_regclass(part) is null then
      execute format('create table %I partition of %s for values from (%L) to (%L)', part, parent,
        make_date(y, 1, 1), make_date(y + 1, 1, 1));
      created := created + 1;
    end if;
  end loop;
  return created;
end $$;

create or replace function touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;

-- ---------------------------------------------------------------------------
-- Tenancy & settings
-- ---------------------------------------------------------------------------
create table school (
  id uuid primary key,
  school_id uuid generated always as (id) stored, -- lets the standard RLS policy apply
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{1,40}$'),
  name text not null,
  short_name text,
  board text not null default 'CBSE',
  timezone text not null default 'Asia/Kolkata',
  locale text not null default 'en',
  status text not null default 'active' check (status in ('active', 'suspended', 'archived')),
  plan text not null default 'standard',
  address jsonb not null default '{}',
  contact jsonb not null default '{}',
  branding jsonb not null default '{}',
  settings jsonb not null default '{}',
  modules jsonb not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
select enable_tenant_rls('school');

create table branch (
  id uuid primary key,
  school_id uuid not null references school(id),
  code text not null,
  name text not null,
  address jsonb not null default '{}',
  is_main boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (school_id, code)
);
select enable_tenant_rls('branch');

create table academic_year (
  id uuid primary key,
  school_id uuid not null references school(id),
  name text not null,
  starts_on date not null,
  ends_on date not null,
  is_current boolean not null default false,
  status text not null default 'open' check (status in ('planned', 'open', 'closed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (school_id, name),
  check (ends_on > starts_on)
);
create unique index academic_year_one_current on academic_year (school_id) where is_current;
select enable_tenant_rls('academic_year');

create table term (
  id uuid primary key,
  school_id uuid not null references school(id),
  academic_year_id uuid not null references academic_year(id),
  name text not null,
  starts_on date not null,
  ends_on date not null,
  sort int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index term_year on term (school_id, academic_year_id);
select enable_tenant_rls('term');

create table class (
  id uuid primary key,
  school_id uuid not null references school(id),
  branch_id uuid not null references branch(id),
  name text not null,
  grade_level int not null,
  stream text,
  sort int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (school_id, branch_id, name)
);
select enable_tenant_rls('class');

create table section (
  id uuid primary key,
  school_id uuid not null references school(id),
  branch_id uuid not null references branch(id),
  class_id uuid not null references class(id),
  academic_year_id uuid not null references academic_year(id),
  name text not null,
  capacity int not null default 40,
  room text,
  class_teacher_membership_id uuid,
  periods_per_day int not null default 8,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (school_id, academic_year_id, class_id, name)
);
create index section_class on section (school_id, class_id);
select enable_tenant_rls('section');

create table subject (
  id uuid primary key,
  school_id uuid not null references school(id),
  code text not null,
  name text not null,
  kind text not null default 'scholastic' check (kind in ('scholastic', 'co_scholastic', 'activity')),
  is_elective boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (school_id, code)
);
select enable_tenant_rls('subject');

create table house (
  id uuid primary key,
  school_id uuid not null references school(id),
  name text not null,
  color text,
  created_at timestamptz not null default now(),
  unique (school_id, name)
);
select enable_tenant_rls('house');

create table grading_scheme (
  id uuid primary key,
  school_id uuid not null references school(id),
  name text not null,
  board text,
  -- [{ "grade": "A1", "min": 91, "max": 100, "point": 10 }]
  bands jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (school_id, name)
);
select enable_tenant_rls('grading_scheme');

create table holiday (
  id uuid primary key,
  school_id uuid not null references school(id),
  branch_id uuid references branch(id),
  on_date date not null,
  name text not null,
  kind text not null default 'holiday' check (kind in ('holiday', 'event', 'exam', 'vacation')),
  created_at timestamptz not null default now()
);
create index holiday_date on holiday (school_id, on_date);
select enable_tenant_rls('holiday');

-- Gapless number series (receipts, admission no, TC no). Row-locked inside the business txn.
create table number_series (
  school_id uuid not null references school(id),
  branch_id uuid not null references branch(id),
  series text not null,
  fiscal_year text not null,
  counter_prefix text not null default '',
  prefix text not null default '',
  pad int not null default 5,
  next_value bigint not null default 1,
  updated_at timestamptz not null default now(),
  primary key (school_id, branch_id, series, fiscal_year, counter_prefix)
);
select enable_tenant_rls('number_series');

-- ---------------------------------------------------------------------------
-- Identity (global; Better Auth tables). No tenant data, no RLS, granted to edugex_api directly.
-- ---------------------------------------------------------------------------
create table auth_user (
  id text primary key,
  name text not null,
  email text not null unique,
  email_verified boolean not null default false,
  image text,
  phone_number text unique,
  phone_number_verified boolean not null default false,
  username text unique,
  display_username text,
  two_factor_enabled boolean not null default false,
  is_platform_admin boolean not null default false,
  locale text not null default 'en',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table auth_session (
  id text primary key,
  user_id text not null references auth_user(id) on delete cascade,
  token text not null unique,
  expires_at timestamptz not null,
  ip_address text,
  user_agent text,
  active_school_id uuid,
  impersonated_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index auth_session_user on auth_session (user_id);

create table auth_account (
  id text primary key,
  user_id text not null references auth_user(id) on delete cascade,
  account_id text not null,
  provider_id text not null,
  access_token text,
  refresh_token text,
  id_token text,
  access_token_expires_at timestamptz,
  refresh_token_expires_at timestamptz,
  scope text,
  password text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index auth_account_user on auth_account (user_id);

create table auth_verification (
  id text primary key,
  identifier text not null,
  value text not null,
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index auth_verification_identifier on auth_verification (identifier);

create table auth_two_factor (
  id text primary key,
  user_id text not null references auth_user(id) on delete cascade,
  secret text not null,
  backup_codes text not null,
  verified boolean default true,
  failed_verification_count int default 0,
  locked_until timestamptz
);
create index auth_two_factor_user on auth_two_factor (user_id);

grant select, insert, update, delete on auth_user, auth_session, auth_account, auth_verification, auth_two_factor
  to edugex_api;
grant select on auth_user to edugex_app, edugex_platform;

-- ---------------------------------------------------------------------------
-- RBAC (per school)
-- ---------------------------------------------------------------------------
create table role (
  id uuid primary key,
  school_id uuid not null references school(id),
  key text not null,
  name text not null,
  is_system boolean not null default false,
  base_role text,
  grants jsonb not null default '[]', -- [{perm, scope}]
  requires_mfa boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (school_id, key)
);
select enable_tenant_rls('role');

create table membership (
  id uuid primary key,
  school_id uuid not null references school(id),
  user_id text not null references auth_user(id),
  display_name text not null,
  status text not null default 'active' check (status in ('invited', 'active', 'suspended', 'left')),
  staff_id uuid,
  student_id uuid,
  guardian_id uuid,
  perms_version int not null default 1,
  last_seen_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (school_id, user_id)
);
create index membership_user on membership (user_id);
select enable_tenant_rls('membership');

create table membership_role (
  school_id uuid not null references school(id),
  membership_id uuid not null references membership(id) on delete cascade,
  role_id uuid not null references role(id),
  branch_id uuid references branch(id),
  created_at timestamptz not null default now(),
  primary key (membership_id, role_id)
);
create index membership_role_role on membership_role (school_id, role_id);
select enable_tenant_rls('membership_role');

create table permission_override (
  school_id uuid not null references school(id),
  membership_id uuid not null references membership(id) on delete cascade,
  perm text not null,
  scope text not null default 'school',
  effect text not null check (effect in ('grant', 'deny')),
  reason text,
  created_at timestamptz not null default now(),
  primary key (membership_id, perm)
);
select enable_tenant_rls('permission_override');

-- ---------------------------------------------------------------------------
-- Audit log: immutable, monthly partitions.
-- ---------------------------------------------------------------------------
create table audit_log (
  id uuid not null,
  school_id uuid,
  at timestamptz not null default now(),
  actor_user_id text,
  actor_membership_id uuid,
  impersonator_user_id text,
  action text not null,
  entity text not null,
  entity_id text,
  before jsonb,
  after jsonb,
  ip text,
  user_agent text,
  request_id text,
  primary key (id, at)
) partition by range (at);
create index audit_log_school_at on audit_log (school_id, at desc);
create index audit_log_entity on audit_log (school_id, entity, entity_id);
create table audit_log_default partition of audit_log default;

alter table audit_log enable row level security;
alter table audit_log force row level security;
create policy tenant_isolation on audit_log
  using (school_id = app_school_id() or app_is_platform())
  with check (school_id = app_school_id() or app_is_platform());
grant select, insert on audit_log to edugex_app, edugex_platform;

create or replace function audit_log_immutable() returns trigger language plpgsql as $$
begin raise exception 'audit_log is append-only'; end $$;
create trigger audit_log_no_update before update or delete on audit_log
  for each row execute function audit_log_immutable();

-- ---------------------------------------------------------------------------
-- Jobs, chunks, outbox, idempotency
-- ---------------------------------------------------------------------------
create table job (
  id uuid primary key,
  school_id uuid not null references school(id),
  kind text not null,
  status text not null default 'queued' check (status in ('queued', 'running', 'succeeded', 'failed', 'partial', 'cancelled')),
  total int not null default 0,
  done int not null default 0,
  failed int not null default 0,
  params jsonb not null default '{}',
  result jsonb,
  error text,
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  finished_at timestamptz
);
create index job_school_created on job (school_id, created_at desc);
select enable_tenant_rls('job');

create table job_chunk (
  job_id uuid not null references job(id) on delete cascade,
  school_id uuid not null references school(id),
  idx int not null,
  status text not null default 'queued' check (status in ('queued', 'running', 'done', 'failed', 'dead')),
  items int not null default 0,
  attempts int not null default 0,
  error text,
  updated_at timestamptz not null default now(),
  primary key (job_id, idx)
);
create index job_chunk_failed on job_chunk (school_id, job_id) where status in ('failed', 'dead');
select enable_tenant_rls('job_chunk');

create table outbox (
  id bigint generated always as identity primary key,
  school_id uuid not null references school(id),
  topic text not null,
  payload jsonb not null,
  created_at timestamptz not null default now(),
  sent_at timestamptz
);
create index outbox_unsent on outbox (id) where sent_at is null;
select enable_tenant_rls('outbox');
grant usage on all sequences in schema public to edugex_app, edugex_platform;

create table idempotency_key (
  school_id uuid not null references school(id),
  key text not null,
  scope text not null,
  response jsonb,
  created_at timestamptz not null default now(),
  primary key (school_id, scope, key)
);
select enable_tenant_rls('idempotency_key');

create trigger school_touch before update on school for each row execute function touch_updated_at();
create trigger membership_touch before update on membership for each row execute function touch_updated_at();
create trigger job_touch before update on job for each row execute function touch_updated_at();
