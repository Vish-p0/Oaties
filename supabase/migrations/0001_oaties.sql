-- Oaties database. Paste this whole file into Supabase > SQL Editor and press Run, once.
-- Customers never get direct access to orders: they go through the functions below,
-- which check prices, dates and pack limits on the server.

begin;

-- ---------------------------------------------------------------- tables
create table public.settings (
  id int primary key default 1 check (id = 1),
  delivery_fee int not null default 500 check (delivery_fee >= 0),
  areas text[] not null default '{Colombo,Gampaha}',
  default_capacity int not null default 20 check (default_capacity >= 0),
  cutoff_dow int not null default 4 check (cutoff_dow between 0 and 6),   -- 0 Sunday ... 4 Thursday
  cutoff_time time not null default '20:00',
  weeks_ahead int not null default 3 check (weeks_ahead between 1 and 12),
  bank_name text not null default '',
  bank_branch text not null default '',
  bank_account_name text not null default '',
  bank_account_no text not null default ''
);

create table public.cookies (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (length(name) between 1 and 24),
  full_name text not null check (length(full_name) between 1 and 60),
  weight_g int not null check (weight_g > 0),
  ingredients text not null default '',
  contains text not null default '',
  color text not null default '#ecbd58' check (color ~ '^#[0-9a-fA-F]{6}$'),
  image_url text not null default '',
  status text not null default 'live' check (status in ('live','sold_out','hidden')),
  sort int not null default 100,
  created_at timestamptz not null default now()
);

create table public.packs (
  id uuid primary key default gen_random_uuid(),
  cookie_id uuid not null references public.cookies on delete cascade,
  size int not null check (size between 1 and 100),
  price int not null check (price > 0),
  old_price int check (old_price > 0),
  unique (cookie_id, size)
);

create table public.delivery_days (
  day date primary key,
  capacity int not null check (capacity >= 0),
  cutoff timestamptz not null,
  is_open boolean not null default true
);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,                          -- what people read out, like OAT-7K3QF
  token uuid not null unique default gen_random_uuid(), -- the secret in the customer's order link
  name text not null,
  phone text not null,
  area text not null,
  address text not null,
  note text not null default '',
  day date not null references public.delivery_days,
  payment_method text not null check (payment_method in ('bank','cod')),
  payment_status text not null default 'unpaid' check (payment_status in ('unpaid','slip_sent','paid')),
  status text not null default 'received' check (status in ('received','confirmed','baking','on_the_way','delivered','cancelled')),
  subtotal int not null,
  delivery_fee int not null,
  total int not null,
  slip_path text,
  created_at timestamptz not null default now()
);
create index orders_day on public.orders (day);
create index orders_phone on public.orders (phone, created_at);

-- Items keep the name and price from the moment of ordering
create table public.order_items (
  id bigint generated always as identity primary key,
  order_id uuid not null references public.orders on delete cascade,
  cookie_id uuid references public.cookies on delete set null,
  cookie_name text not null,
  pack_size int not null,
  unit_price int not null,
  qty int not null check (qty between 1 and 20)
);
create index order_items_order on public.order_items (order_id);

create table public.admins (user_id uuid primary key references auth.users on delete cascade);

-- ---------------------------------------------------------------- helpers
create function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.admins where user_id = (select auth.uid())) $$;

-- The last cut-off (Thursday 8pm by default) before a delivery day, Sri Lanka time
create function public.default_cutoff(d date) returns timestamptz
language sql stable security definer set search_path = '' as $$
  select ((d - (case when (extract(dow from d)::int - s.cutoff_dow + 7) % 7 = 0 then 7
                     else (extract(dow from d)::int - s.cutoff_dow + 7) % 7 end)) + s.cutoff_time)
         at time zone 'Asia/Colombo'
  from public.settings s where s.id = 1 $$;

-- Opens the coming weekends automatically; days Anavi has changed are left alone
create function public.ensure_days() returns void
language sql volatile security definer set search_path = '' as $$
  insert into public.delivery_days (day, capacity, cutoff)
  select g::date, s.default_capacity, public.default_cutoff(g::date)
  from public.settings s,
       generate_series((now() at time zone 'Asia/Colombo')::date + 1,
                       (now() at time zone 'Asia/Colombo')::date + s.weeks_ahead * 7, interval '1 day') g
  where s.id = 1 and extract(isodow from g) in (6, 7)
  on conflict (day) do nothing $$;

create function public.packs_booked(d date) returns int
language sql stable security definer set search_path = '' as $$
  select coalesce(sum(i.qty), 0)::int from public.orders o join public.order_items i on i.order_id = o.id
  where o.day = d and o.status <> 'cancelled' $$;

create function public.clean_phone(p text) returns text
language sql immutable set search_path = '' as $$
  select case when regexp_replace(p, '[^0-9]', '', 'g') ~ '^94[0-9]{9}$'
              then '0' || substr(regexp_replace(p, '[^0-9]', '', 'g'), 3)
              else regexp_replace(p, '[^0-9]', '', 'g') end $$;

-- ---------------------------------------------------------------- what the shop can call
create function public.shop_info() returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare s public.settings;
begin
  perform public.ensure_days();
  select * into s from public.settings where id = 1;
  return jsonb_build_object(
    'fee', s.delivery_fee, 'areas', to_jsonb(s.areas), 'cutoffDow', s.cutoff_dow, 'cutoffTime', to_char(s.cutoff_time, 'HH24:MI'),
    'days', coalesce((select jsonb_agg(jsonb_build_object('day', d.day, 'left', greatest(0, d.capacity - public.packs_booked(d.day)), 'cutoff', d.cutoff) order by d.day)
      from public.delivery_days d
      where d.is_open and d.cutoff > now() and d.day > (now() at time zone 'Asia/Colombo')::date), '[]'::jsonb));
end $$;

-- p: {name, phone, area, address, note, day, pay, items: [{pack, qty}]}
create function public.place_order(p jsonb) returns jsonb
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

  insert into public.orders (code, name, phone, area, address, note, day, payment_method, subtotal, delivery_fee, total)
  values (v_code, trim(p->>'name'), v_phone, p->>'area', trim(p->>'address'), trim(coalesce(p->>'note', '')), d.day, p->>'pay', v_sub, s.delivery_fee, v_sub + s.delivery_fee)
  returning * into o;
  insert into public.order_items (order_id, cookie_id, cookie_name, pack_size, unit_price, qty)
  select o.id, c.id, c.full_name, k.size, k.price, l.qty
  from pg_temp._lines l join public.packs k on k.id = l.pack join public.cookies c on c.id = k.cookie_id order by c.sort, k.size;
  return jsonb_build_object('token', o.token, 'code', o.code, 'total', o.total);
end $$;

-- What a customer sees on their private order page
create function public.get_order(p_token uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('code', o.code, 'name', o.name, 'day', o.day, 'area', o.area, 'pay', o.payment_method, 'paid', o.payment_status, 'status', o.status,
    'subtotal', o.subtotal, 'fee', o.delivery_fee, 'total', o.total,
    'items', (select jsonb_agg(jsonb_build_object('name', i.cookie_name, 'size', i.pack_size, 'price', i.unit_price, 'qty', i.qty) order by i.id) from public.order_items i where i.order_id = o.id),
    'bank', case when o.payment_method = 'bank' and o.payment_status <> 'paid' and o.status <> 'cancelled'
      then (select jsonb_build_object('name', s.bank_name, 'branch', s.bank_branch, 'holder', s.bank_account_name, 'number', s.bank_account_no) from public.settings s where s.id = 1) end)
  from public.orders o where o.token = p_token $$;

-- Lost the link? The order number and phone together bring it back
create function public.find_order(p_code text, p_phone text) returns uuid
language sql stable security definer set search_path = '' as $$
  select token from public.orders
  where code = 'OAT-' || regexp_replace(upper(regexp_replace(p_code, '\s', '', 'g')), '^OAT-?', '') and phone = public.clean_phone(p_phone) $$;

create function public.can_add_slip(p_path text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.orders o where o.token::text = split_part(p_path, '/', 1)
    and o.payment_method = 'bank' and o.payment_status <> 'paid' and o.status <> 'cancelled')
  and (select count(*) from storage.objects x where x.bucket_id = 'slips' and split_part(x.name, '/', 1) = split_part(p_path, '/', 1)) < 5 $$;

create function public.attach_slip(p_token uuid, p_path text) returns boolean
language plpgsql volatile security definer set search_path = '' as $$
begin
  if split_part(p_path, '/', 1) <> p_token::text
     or not exists (select 1 from storage.objects where bucket_id = 'slips' and name = p_path) then return false; end if;
  update public.orders set slip_path = p_path, payment_status = 'slip_sent'
  where token = p_token and payment_method = 'bank' and payment_status <> 'paid' and status <> 'cancelled';
  return found;
end $$;

-- ---------------------------------------------------------------- what only the admin can call
create function public.admin_days() returns table (day date, capacity int, cutoff timestamptz, is_open boolean, booked int)
language plpgsql volatile security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'NOT_ADMIN'; end if;
  perform public.ensure_days();
  return query select d.day, d.capacity, d.cutoff, d.is_open, public.packs_booked(d.day) from public.delivery_days d
    where d.day >= (now() at time zone 'Asia/Colombo')::date - 14 order by d.day;
end $$;

-- p: {id?, slug, name, full_name, weight_g, ingredients, contains, color, image_url, status, sort, packs: [{size, price, old_price}]}
create function public.save_cookie(p jsonb) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare v_id uuid := (p->>'id')::uuid;
begin
  if not public.is_admin() then raise exception 'NOT_ADMIN'; end if;
  if jsonb_typeof(p->'packs') is distinct from 'array' or jsonb_array_length(p->'packs') = 0 then raise exception 'NO_PACKS'; end if;
  if v_id is null then
    insert into public.cookies (slug, name, full_name, weight_g, ingredients, contains, color, image_url, status, sort)
    values (p->>'slug', p->>'name', p->>'full_name', (p->>'weight_g')::int, p->>'ingredients', p->>'contains', p->>'color', p->>'image_url', p->>'status', (p->>'sort')::int)
    returning id into v_id;
  else
    update public.cookies set name = p->>'name', full_name = p->>'full_name', weight_g = (p->>'weight_g')::int, ingredients = p->>'ingredients',
      contains = p->>'contains', color = p->>'color', image_url = p->>'image_url', status = p->>'status', sort = (p->>'sort')::int where id = v_id;
    if not found then raise exception 'ITEM_GONE'; end if;
  end if;
  delete from public.packs where cookie_id = v_id and size not in (select (x->>'size')::int from jsonb_array_elements(p->'packs') x);
  insert into public.packs (cookie_id, size, price, old_price)
  select v_id, (x->>'size')::int, (x->>'price')::int, nullif(x->>'old_price', '')::int from jsonb_array_elements(p->'packs') x
  on conflict (cookie_id, size) do update set price = excluded.price, old_price = excluded.old_price;
  return v_id;
end $$;

-- ---------------------------------------------------------------- security
alter table public.settings enable row level security;
alter table public.cookies enable row level security;
alter table public.packs enable row level security;
alter table public.delivery_days enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.admins enable row level security;

revoke all on public.settings, public.cookies, public.packs, public.delivery_days, public.orders, public.order_items, public.admins from anon, authenticated;
grant select on public.cookies, public.packs to anon;
grant select on public.cookies, public.packs, public.settings, public.delivery_days, public.orders, public.order_items, public.admins to authenticated;
grant update on public.settings to authenticated;
grant insert, update on public.delivery_days to authenticated;
grant update (status, payment_status) on public.orders to authenticated;
grant delete on public.cookies to authenticated;

create policy "anyone sees shown cookies" on public.cookies for select to anon, authenticated using (status <> 'hidden' or (select public.is_admin()));
create policy "anyone sees shown packs" on public.packs for select to anon, authenticated using (exists (select 1 from public.cookies c where c.id = cookie_id));
create policy "admin deletes cookies" on public.cookies for delete to authenticated using ((select public.is_admin()));
create policy "admin reads settings" on public.settings for select to authenticated using ((select public.is_admin()));
create policy "admin edits settings" on public.settings for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "admin days" on public.delivery_days for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "admin reads orders" on public.orders for select to authenticated using ((select public.is_admin()));
create policy "admin updates orders" on public.orders for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "admin reads items" on public.order_items for select to authenticated using ((select public.is_admin()));
create policy "admin sees self" on public.admins for select to authenticated using (user_id = (select auth.uid()));

revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.shop_info(), public.place_order(jsonb), public.get_order(uuid), public.find_order(text, text), public.can_add_slip(text), public.attach_slip(uuid, text), public.is_admin() to anon, authenticated;
grant execute on function public.admin_days(), public.save_cookie(jsonb), public.default_cutoff(date) to authenticated;

-- ---------------------------------------------------------------- file storage
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('slips', 'slips', false, 8388608, '{image/jpeg,image/png,image/webp,image/heic,image/heif,application/pdf}'),
  ('cookies', 'cookies', true, 5242880, '{image/webp,image/png,image/jpeg}')
on conflict (id) do nothing;
create policy "customers add slips to their order" on storage.objects for insert to anon, authenticated with check (bucket_id = 'slips' and public.can_add_slip(name));
create policy "admin sees slips" on storage.objects for select to authenticated using (bucket_id = 'slips' and (select public.is_admin()));
create policy "admin adds cookie photos" on storage.objects for insert to authenticated with check (bucket_id = 'cookies' and (select public.is_admin()));

-- New orders appear in the admin page by themselves
alter publication supabase_realtime add table public.orders;

-- ---------------------------------------------------------------- starting data (bank details are placeholders)
insert into public.settings (id, bank_name, bank_branch, bank_account_name, bank_account_no)
values (1, 'Placeholder Bank', 'Gampaha', 'Account name to be added', '0000000000');

with c as (
  insert into public.cookies (slug, name, full_name, weight_g, ingredients, contains, color, image_url, sort) values
  ('simply', 'Simply', 'Simply Oaties', 57, 'Rolled oats, flour, brown sugar, white sugar, dark chocolate chips, butter, Astra margarine', 'Gluten, oats and milk', '#ecbd58', '/img/simply.webp', 10),
  ('homely', 'Homely', 'Homely Oaties', 50, 'Rolled oats, flour, brown sugar, white sugar, banana, cinnamon, dark chocolate chips, butter, Astra margarine', 'Gluten, oats and milk', '#fdf6e2', '/img/homely.webp', 20),
  ('granola', 'Granola', 'Granola Oaties', 60, 'Rolled oats, oat flour, flax seeds, pumpkin seeds, almonds, Ajwa dates, dried cranberries, honey, banana, butter, peanut butter, cinnamon, salt', 'Almonds, peanuts, oats and milk', '#e08a3a', '/img/granola.webp', 30),
  ('sweet', 'Sweet Escape', 'Oaties Sweet Escape', 30, 'Flour, brown sugar, white sugar, dark chocolate chips, butter, Astra margarine', 'Gluten and milk', '#f8e0a4', '/img/sweet.webp', 40)
  returning id, slug)
insert into public.packs (cookie_id, size, price, old_price)
select c.id, v.size, v.price, v.old_price from c join (values
  ('simply', 5, 1500, 1750), ('homely', 5, 1650, 1900), ('granola', 3, 1500, 1650), ('granola', 5, 2500, null), ('sweet', 5, 1250, 1400)
) v (slug, size, price, old_price) on v.slug = c.slug;

commit;
