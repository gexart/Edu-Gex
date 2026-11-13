-- Platform registry for the Super Admin console. Cross-tenant, holds no student PII, and is
-- reachable only by the edugex_platform role (no tenant grants). Replaces the planned D1
-- registry (DECISIONS.md: keeps onboarding transactional and testable).

create table platform_plan (
  key text primary key,
  name text not null,
  max_students int,
  price_paise_per_student_year bigint not null default 0,
  modules jsonb not null default '{}',
  created_at timestamptz not null default now()
);
insert into platform_plan (key, name, max_students, price_paise_per_student_year) values
  ('trial', 'Trial (60 days)', 500, 0),
  ('standard', 'Standard', 5000, 60000),
  ('enterprise', 'Enterprise', 100000, 45000);

create table platform_subscription (
  school_id uuid primary key references school(id),
  plan_key text not null references platform_plan(key),
  starts_on date not null,
  ends_on date,
  billing_contact jsonb not null default '{}',
  status text not null default 'active' check (status in ('trial', 'active', 'past_due', 'cancelled')),
  updated_at timestamptz not null default now()
);

create table feature_flag (
  key text not null,
  school_id uuid references school(id),
  enabled boolean not null,
  note text,
  updated_by text not null,
  updated_at timestamptz not null default now()
);
create unique index feature_flag_scope on feature_flag (key, coalesce(school_id, '00000000-0000-0000-0000-000000000000'::uuid));

create table platform_announcement (
  id uuid primary key,
  title text not null,
  body text not null,
  audience text not null default 'all' check (audience in ('all', 'admins')),
  school_id uuid references school(id),
  starts_at timestamptz not null,
  ends_at timestamptz,
  created_by text not null,
  created_at timestamptz not null default now()
);

create table support_ticket (
  id uuid primary key,
  school_id uuid not null references school(id),
  subject text not null,
  body text not null,
  status text not null default 'open' check (status in ('open', 'pending', 'resolved', 'closed')),
  priority text not null default 'normal' check (priority in ('low', 'normal', 'high', 'urgent')),
  created_by_membership uuid,
  assignee text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index support_ticket_status on support_ticket (status, priority, created_at desc);
create index support_ticket_school on support_ticket (school_id, created_at desc);

create table support_ticket_message (
  id uuid primary key,
  ticket_id uuid not null references support_ticket(id) on delete cascade,
  author text not null,
  from_platform boolean not null default false,
  body text not null,
  created_at timestamptz not null default now()
);
create index support_ticket_message_ticket on support_ticket_message (ticket_id, created_at);

-- Every impersonation is recorded here as well as in audit_log.
create table impersonation (
  id uuid primary key,
  platform_user_id text not null,
  school_id uuid not null references school(id),
  target_user_id text not null,
  reason text not null,
  session_id text not null,
  started_at timestamptz not null default now(),
  expires_at timestamptz not null,
  ended_at timestamptz
);

grant select, insert, update, delete on platform_plan, platform_subscription, feature_flag, platform_announcement,
  support_ticket_message, impersonation to edugex_platform;
grant select, insert, update on support_ticket to edugex_platform;

-- Schools can raise and read their own tickets through a tenant-scoped view.
alter table support_ticket enable row level security;
create policy tenant_isolation on support_ticket using (school_id = app_school_id() or app_is_platform())
  with check (school_id = app_school_id() or app_is_platform());
grant select, insert on support_ticket to edugex_app;
alter table support_ticket_message enable row level security;
create policy tenant_isolation on support_ticket_message
  using (app_is_platform() or exists (select 1 from support_ticket t where t.id = ticket_id and t.school_id = app_school_id()))
  with check (app_is_platform() or exists (select 1 from support_ticket t where t.id = ticket_id and t.school_id = app_school_id()));
grant select, insert on support_ticket_message to edugex_app;
-- Tenants read active announcements and flags (no writes).
grant select on platform_announcement, feature_flag to edugex_app;

-- Better Auth admin plugin fields (impersonation, banning). Platform admins have role 'platform'.
alter table auth_user add column role text;
alter table auth_user add column banned boolean default false;
alter table auth_user add column ban_reason text;
alter table auth_user add column ban_expires timestamptz;
update auth_user set role = 'platform' where is_platform_admin;
