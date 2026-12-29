-- Lets the admin delete a delivery date, and shows every past date instead of only the last two weeks.
-- Nothing is lost: a deleted date is only marked, so weekends that open by themselves don't bring it back.
begin;

alter table public.delivery_days add column if not exists removed boolean not null default false;

create or replace function public.admin_days() returns table (day date, capacity int, cutoff timestamptz, is_open boolean, booked int)
language plpgsql volatile security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'NOT_ADMIN'; end if;
  perform public.ensure_days();
  return query select d.day, d.capacity, d.cutoff, d.is_open, public.packs_booked(d.day) from public.delivery_days d
    where not d.removed or public.packs_booked(d.day) > 0 order by d.day;
end $$;

-- A date with orders on it can't be deleted
create or replace function public.delete_day(p_day date) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'NOT_ADMIN'; end if;
  perform 1 from public.delivery_days where day = p_day for update; -- waits for any order being placed right now
  if public.packs_booked(p_day) > 0 then raise exception 'DAY_HAS_ORDERS'; end if;
  update public.delivery_days set removed = true, is_open = false where day = p_day;
end $$;
revoke execute on function public.delete_day(date) from public, anon, authenticated;
grant execute on function public.delete_day(date) to authenticated;

-- Opening a deleted date again brings it back
create or replace function public.reopen_day() returns trigger language plpgsql set search_path = '' as $$
begin if new.is_open then new.removed := false; end if; return new; end $$;
revoke execute on function public.reopen_day() from public, anon, authenticated;
drop trigger if exists reopen_day on public.delivery_days;
create trigger reopen_day before insert or update on public.delivery_days for each row execute function public.reopen_day();

commit;
