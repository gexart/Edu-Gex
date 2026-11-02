-- Partition maintenance callable by the platform role without owning the tables.
-- SECURITY DEFINER runs as the migration owner; the allow-list stops it being used on
-- arbitrary tables, and search_path is pinned to avoid hijacking.

create table if not exists partition_policy (
  table_name text primary key,
  granularity text not null check (granularity in ('month', 'year')),
  online_months int not null default 36
);
insert into partition_policy (table_name, granularity, online_months) values ('audit_log', 'month', 24)
  on conflict (table_name) do nothing;
grant select on partition_policy to edugex_platform;

create or replace function ensure_partitions_ahead(tbl text, from_day date, ahead int)
  returns int language plpgsql security definer set search_path = public, pg_temp as $$
declare
  g text;
begin
  select granularity into g from partition_policy where table_name = tbl;
  if g is null then
    raise exception 'table % is not registered in partition_policy', tbl;
  end if;
  if ahead < 0 or ahead > 24 then
    raise exception 'ahead out of range';
  end if;
  if g = 'month' then
    return ensure_monthly_partitions(tbl::regclass, date_trunc('month', from_day)::date, ahead + 1);
  end if;
  return ensure_yearly_partitions(tbl::regclass, extract(year from from_day)::int, greatest(1, ahead / 12 + 1));
end $$;

revoke all on function ensure_partitions_ahead(text, date, int) from public;
grant execute on function ensure_partitions_ahead(text, date, int) to edugex_platform;
