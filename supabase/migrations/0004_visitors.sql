-- Counts how many people visit the shop, for the Analytics page.
-- Only a random number per browser is kept, with the day and how far they got. No names, addresses or IPs.
begin;

create table if not exists public.visits (
  day date not null,
  visitor uuid not null,
  step smallint not null default 1 check (step between 1 and 3), -- 1 visited, 2 added to cart, 3 ordered
  primary key (day, visitor)
);
alter table public.visits enable row level security;
revoke all on public.visits from anon, authenticated; -- only the two functions below touch it

create or replace function public.log_visit(p_visitor uuid, p_step int) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare v_day date := (now() at time zone 'Asia/Colombo')::date;
begin
  if p_visitor is null or p_step is null or p_step not between 1 and 3 then return; end if;
  update public.visits set step = p_step where day = v_day and visitor = p_visitor and step < p_step;
  if found or exists (select 1 from public.visits where day = v_day and visitor = p_visitor) then return; end if;
  if (select count(*) from public.visits where day = v_day) >= 5000 then return; end if; -- stops anyone filling the database
  insert into public.visits (day, visitor, step) values (v_day, p_visitor, p_step) on conflict do nothing;
end $$;

-- Different people in the period, how far they got, and a count for each day, week or month
create or replace function public.visit_stats(p_from date, p_to date, p_by text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'NOT_ADMIN'; end if;
  if p_by not in ('day', 'week', 'month') then raise exception 'BAD_UNIT'; end if;
  return (
    select jsonb_build_object(
      'since', (select min(day) from public.visits),
      'visitors', count(distinct v.visitor), 'cart', count(distinct v.visitor) filter (where v.step >= 2), 'ordered', count(distinct v.visitor) filter (where v.step = 3),
      'series', coalesce((select jsonb_object_agg(s.at, s.n) from (
        select date_trunc(p_by, x.day::timestamp)::date as at, count(distinct x.visitor) as n from public.visits x where x.day between p_from and p_to group by 1) s), '{}'::jsonb))
    from public.visits v where v.day between p_from and p_to);
end $$;

revoke execute on function public.log_visit(uuid, int), public.visit_stats(date, date, text) from public, anon, authenticated;
grant execute on function public.log_visit(uuid, int) to anon, authenticated;
grant execute on function public.visit_stats(date, date, text) to authenticated;

commit;
