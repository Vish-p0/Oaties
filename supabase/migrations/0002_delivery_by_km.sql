-- Delivery is charged by distance: customers share a Google Maps location, Ama enters the km,
-- and the charge is collected in cash. Run this once, after 0001_oaties.sql.

begin;

alter table public.settings add column per_km int not null default 20 check (per_km >= 0);
alter table public.settings drop column delivery_fee;

alter table public.orders alter column delivery_fee drop not null;                      -- empty until Ama works it out
alter table public.orders add column per_km int not null default 0 check (per_km >= 0); -- the rate the customer saw when ordering
alter table public.orders add column delivery_km numeric(6,1) check (delivery_km >= 0);
alter table public.orders add column location_url text not null default '';

-- Only links that really go to Google Maps, because Ama opens them
create function public.is_map_link(p text) returns boolean
language sql immutable set search_path = '' as $$
  select length(p) <= 1000 and p ~ '^https://((www\.)?google\.(com|lk|com\.[a-z]{2}|co\.[a-z]{2})/maps[/?]|maps\.google\.(com|lk|com\.[a-z]{2}|co\.[a-z]{2})/|maps\.app\.goo\.gl/|goo\.gl/maps/)[^[:space:]<>"]+$' $$;

create or replace function public.shop_info() returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare s public.settings;
begin
  perform public.ensure_days();
  select * into s from public.settings where id = 1;
  return jsonb_build_object(
    'perKm', s.per_km, 'fee', 0, -- 'fee' only keeps the previous version of the site running until the new one is live
    'areas', to_jsonb(s.areas), 'cutoffDow', s.cutoff_dow, 'cutoffTime', to_char(s.cutoff_time, 'HH24:MI'),
    'days', coalesce((select jsonb_agg(jsonb_build_object('day', d.day, 'left', greatest(0, d.capacity - public.packs_booked(d.day)), 'cutoff', d.cutoff) order by d.day)
      from public.delivery_days d
      where d.is_open and d.cutoff > now() and d.day > (now() at time zone 'Asia/Colombo')::date), '[]'::jsonb));
end $$;

-- p: {name, phone, area, address, location, note, day, pay, items: [{pack, qty}]}
create or replace function public.place_order(p jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  s public.settings; d public.delivery_days; o public.orders;
  v_phone text := public.clean_phone(coalesce(p->>'phone', ''));
  v_sub int; v_packs int; v_lines int; v_found int; v_code text;
  abc constant text := '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
begin
  select * into s from public.settings where id = 1;
  if length(trim(coalesce(p->>'name', ''))) not between 1 and 80 then raise exception 'BAD_NAME'; end if;
  if v_phone !~ '^0[0-9]{9}$' then raise exception 'BAD_PHONE'; end if;
  if not coalesce(p->>'area', '') = any (s.areas) then raise exception 'BAD_AREA'; end if;
  if length(trim(coalesce(p->>'address', ''))) not between 5 and 300 then raise exception 'BAD_ADDRESS'; end if;
  if not public.is_map_link(coalesce(p->>'location', '')) then raise exception 'BAD_LOCATION'; end if;
  if length(coalesce(p->>'note', '')) > 300 then raise exception 'BAD_NOTE'; end if;
  if coalesce(p->>'pay', '') not in ('bank', 'cod') then raise exception 'BAD_PAY'; end if;
  if jsonb_typeof(p->'items') is distinct from 'array' or jsonb_array_length(p->'items') not between 1 and 30 then raise exception 'EMPTY_CART'; end if;

  -- Lock the day so two people can't take the last packs at once
  select * into d from public.delivery_days where day = (p->>'day')::date for update;
  if not found or not d.is_open or d.cutoff <= now() then raise exception 'DAY_CLOSED'; end if;

  if (select count(*) from public.orders where phone = v_phone and created_at > now() - interval '1 day') >= 5 then raise exception 'TOO_MANY'; end if;

  create temp table if not exists _lines (pack uuid, qty int) on commit drop;
  truncate pg_temp._lines;
  insert into pg_temp._lines select (x->>'pack')::uuid, sum((x->>'qty')::int) from jsonb_array_elements(p->'items') x group by 1;
  if exists (select 1 from pg_temp._lines where qty is null or qty not between 1 and 20) then raise exception 'BAD_QTY'; end if;

  -- Prices always come from the database, never from the browser
  select count(*) into v_lines from pg_temp._lines;
  select count(*), sum(k.price * l.qty), sum(l.qty) into v_found, v_sub, v_packs
  from pg_temp._lines l join public.packs k on k.id = l.pack join public.cookies c on c.id = k.cookie_id and c.status = 'live';
  if v_found <> v_lines then raise exception 'ITEM_GONE'; end if;
  if v_packs > d.capacity - public.packs_booked(d.day) then raise exception 'DAY_FULL'; end if;

  loop
    select 'OAT-' || string_agg(substr(abc, 1 + floor(random() * length(abc))::int, 1), '') into v_code from generate_series(1, 5);
    exit when not exists (select 1 from public.orders where code = v_code);
  end loop;

  -- The total is the cookies alone until the delivery charge is known
  insert into public.orders (code, name, phone, area, address, location_url, note, day, payment_method, subtotal, per_km, total)
  values (v_code, trim(p->>'name'), v_phone, p->>'area', trim(p->>'address'), p->>'location', trim(coalesce(p->>'note', '')), d.day, p->>'pay', v_sub, s.per_km, v_sub)
  returning * into o;
  insert into public.order_items (order_id, cookie_id, cookie_name, pack_size, unit_price, qty)
  select o.id, c.id, c.full_name, k.size, k.price, l.qty
  from pg_temp._lines l join public.packs k on k.id = l.pack join public.cookies c on c.id = k.cookie_id order by c.sort, k.size;
  return jsonb_build_object('token', o.token, 'code', o.code, 'total', o.total);
end $$;

create or replace function public.get_order(p_token uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('code', o.code, 'name', o.name, 'day', o.day, 'area', o.area, 'pay', o.payment_method, 'paid', o.payment_status, 'status', o.status,
    'subtotal', o.subtotal, 'fee', o.delivery_fee, 'km', o.delivery_km, 'perKm', o.per_km, 'total', o.total,
    'items', (select jsonb_agg(jsonb_build_object('name', i.cookie_name, 'size', i.pack_size, 'price', i.unit_price, 'qty', i.qty) order by i.id) from public.order_items i where i.order_id = o.id),
    'bank', case when o.payment_method = 'bank' and o.payment_status <> 'paid' and o.status <> 'cancelled'
      then (select jsonb_build_object('name', s.bank_name, 'branch', s.bank_branch, 'holder', s.bank_account_name, 'number', s.bank_account_no) from public.settings s where s.id = 1) end)
  from public.orders o where o.token = p_token $$;

-- Ama saves the distance and the charge. Leave both empty to clear them.
create function public.set_delivery(p_order uuid, p_km numeric, p_fee int) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'NOT_ADMIN'; end if;
  if p_fee is not null and p_fee not between 0 and 100000 then raise exception 'BAD_FEE'; end if;
  update public.orders set delivery_km = p_km, delivery_fee = p_fee, total = subtotal + coalesce(p_fee, 0) where id = p_order;
  if not found then raise exception 'ITEM_GONE'; end if;
end $$;

revoke execute on function public.is_map_link(text), public.set_delivery(uuid, numeric, int) from public, anon, authenticated;
grant execute on function public.set_delivery(uuid, numeric, int) to authenticated;

commit;
