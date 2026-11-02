-- Cross-module contracts owned by the platform team:
--  * notification: any module requests a notification; the communication module fans it out.
--  * external_charge: transport/hostel/library/inventory post charges; the fees module bills them.

create table notification (
  id uuid not null,
  school_id uuid not null references school(id),
  created_at timestamptz not null default now(),
  category text not null,          -- absence, fee_due, result, notice, emergency, homework, transport, ...
  template_key text not null,      -- registry key (DLT/WhatsApp template mapping lives in comms)
  vars jsonb not null default '{}',
  audience jsonb not null,         -- { studentIds?, guardianIds?, membershipIds?, sectionIds?, classIds?, roles?, all? }
  urgent boolean not null default false,
  channels text[],                 -- null = policy decides (in-app + push, SMS/WA if opted in)
  status text not null default 'queued' check (status in ('queued', 'fanning_out', 'sent', 'partial', 'failed', 'cancelled')),
  dedupe_key text,
  created_by uuid,
  source text,                     -- module that requested it
  ref jsonb,
  primary key (id, created_at)
) partition by range (created_at);
create index notification_school_created on notification (school_id, created_at desc);
create unique index notification_dedupe on notification (school_id, dedupe_key, created_at) where dedupe_key is not null;
create table notification_default partition of notification default;
select enable_tenant_rls('notification');
insert into partition_policy (table_name, granularity, online_months) values ('notification', 'month', 12)
  on conflict (table_name) do nothing;

create table external_charge (
  id uuid primary key,
  school_id uuid not null references school(id),
  student_id uuid not null references student(id),
  source text not null check (source in ('transport', 'hostel', 'library', 'inventory', 'activity', 'other')),
  ref_id uuid,
  fee_head_code text not null,
  description text not null,
  amount_paise bigint not null check (amount_paise >= 0),
  period text,                     -- 'YYYY-MM' for recurring charges, null for one-off
  due_on date,
  status text not null default 'pending' check (status in ('pending', 'billed', 'cancelled')),
  billed_demand_id uuid,
  created_at timestamptz not null default now(),
  unique (school_id, source, ref_id, period)
);
create index external_charge_pending on external_charge (school_id, status, student_id) where status = 'pending';
select enable_tenant_rls('external_charge');
