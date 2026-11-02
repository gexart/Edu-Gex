-- Platform registry (D1, global, no student PII): plans, feature flags, announcements,
-- support tickets. Mirrors of tenant status live in KV for hot reads.
create table if not exists plan (
  key text primary key,
  name text not null,
  max_students integer,
  modules text not null default '[]',
  price_paise_per_student integer,
  created_at text not null default (datetime('now'))
);

create table if not exists tenant (
  school_id text primary key,
  slug text not null unique,
  name text not null,
  plan_key text references plan(key),
  status text not null default 'active',
  created_at text not null default (datetime('now'))
);

create table if not exists feature_flag (
  key text not null,
  school_id text not null default '*',
  enabled integer not null default 0,
  updated_at text not null default (datetime('now')),
  primary key (key, school_id)
);

create table if not exists announcement (
  id text primary key,
  title text not null,
  body text not null,
  audience text not null default 'all',
  starts_at text not null,
  ends_at text,
  created_by text not null
);

create table if not exists support_ticket (
  id text primary key,
  school_id text not null,
  subject text not null,
  body text not null,
  status text not null default 'open',
  priority text not null default 'normal',
  created_by text not null,
  created_at text not null default (datetime('now')),
  updated_at text not null default (datetime('now'))
);
create index if not exists support_ticket_school on support_ticket (school_id, status);

insert or ignore into plan (key, name, max_students, modules) values
  ('standard', 'Standard', 5000, '["all"]'),
  ('enterprise', 'Enterprise', 100000, '["all"]');
