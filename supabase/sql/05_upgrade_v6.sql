-- PlotTag v6 upgrade (run after 04). Adds: market buyers, produce listings, buyer requests (demand),
-- profile settings (photo, business name), platform tools to set roles and verify buyers, officers can post notices.

-- 1. Market buyers are a new kind of user. They are approved ("verified") by the platform admin.
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check check (role in ('farmer','officer','admin','market'));
alter table public.profiles
  add column if not exists avatar_url text,
  add column if not exists business text,
  add column if not exists verified boolean not null default false;

create or replace function public.is_verified() returns boolean language sql stable security definer set search_path = public
as $$ select coalesce((select verified from public.profiles where id = auth.uid()), false) $$;

create or replace function public.update_my_profile(n text, ph text, av text default null, biz text default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.profiles set
    full_name = coalesce(nullif(trim(n), ''), full_name),
    phone = nullif(trim(coalesce(ph, '')), ''),
    avatar_url = coalesce(av, avatar_url),
    business = coalesce(biz, business)
  where id = auth.uid();
end $$;

create or replace function public.become_market(biz text, ph text) returns void language plpgsql security definer set search_path = public as $$
begin
  if public.my_org() is not null then raise exception 'You already belong to a farm space'; end if;
  update public.profiles set role = 'market', business = trim(biz), phone = trim(ph), verified = false where id = auth.uid();
  insert into public.notifications (user_id, kind, title, body, url)
    select user_id, 'market', 'New buyer to approve', trim(biz), '?v=market' from public.platform_admins;
end $$;

-- 2. Produce listings (farm admins publish what is ready to sell)
create table if not exists public.listings (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null default public.my_org() references public.organizations(id) on delete cascade,
  plot_id uuid references public.plots(id) on delete set null,
  org_name text, photo_url text,
  crop text not null, qty_kg numeric not null check (qty_kg > 0), price_per_kg numeric,
  available_from date not null default current_date,
  status text not null default 'available' check (status in ('available','reserved','sold')),
  note text,
  created_by uuid default auth.uid() references public.profiles(id) on delete set null,
  created_at timestamptz not null default now());
alter table public.listings enable row level security;

create or replace function public.t_listing_fill() returns trigger language plpgsql security definer set search_path = public as $$
begin
  select name into new.org_name from public.organizations where id = new.org_id;
  if new.plot_id is not null then
    select photo_url into new.photo_url from public.plots where id = new.plot_id and org_id = new.org_id;
  end if;
  return new;
end $$;
drop trigger if exists trg_listing_fill on public.listings;
create trigger trg_listing_fill before insert on public.listings for each row execute function public.t_listing_fill();

drop policy if exists l_read on public.listings;
drop policy if exists l_insert on public.listings;
drop policy if exists l_update on public.listings;
drop policy if exists l_delete on public.listings;
create policy l_read on public.listings for select using (
  org_id = public.my_org() or (public.my_role() = 'market' and public.is_verified()) or public.is_platform_admin());
create policy l_insert on public.listings for insert with check (org_id = public.my_org() and public.my_role() = 'admin');
create policy l_update on public.listings for update using (org_id = public.my_org() and public.my_role() = 'admin') with check (org_id = public.my_org());
create policy l_delete on public.listings for delete using (org_id = public.my_org() and public.my_role() = 'admin');

-- 3. Buyer requests. org_id empty = an open demand that any farm admin can pick up.
create table if not exists public.market_orders (
  id uuid primary key default gen_random_uuid(),
  buyer_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  buyer_name text, buyer_phone text,
  org_id uuid references public.organizations(id) on delete cascade,
  listing_id uuid references public.listings(id) on delete set null,
  crop text not null, qty_kg numeric not null check (qty_kg > 0), price_offer numeric,
  needed_by date, message text,
  status text not null default 'open' check (status in ('open','accepted','declined','fulfilled','cancelled')),
  reply text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
alter table public.market_orders enable row level security;

create or replace function public.t_order_fill() returns trigger language plpgsql security definer set search_path = public as $$
begin
  select coalesce(nullif(business, ''), full_name), phone into new.buyer_name, new.buyer_phone from public.profiles where id = new.buyer_id;
  if new.listing_id is not null then
    select org_id, crop into new.org_id, new.crop from public.listings where id = new.listing_id;
  end if;
  return new;
end $$;
drop trigger if exists trg_order_fill on public.market_orders;
create trigger trg_order_fill before insert on public.market_orders for each row execute function public.t_order_fill();

drop policy if exists o_read on public.market_orders;
drop policy if exists o_insert on public.market_orders;
create policy o_read on public.market_orders for select using (
  buyer_id = auth.uid()
  or (public.my_role() = 'admin' and (org_id = public.my_org() or org_id is null))
  or public.is_platform_admin());
create policy o_insert on public.market_orders for insert with check (
  buyer_id = auth.uid() and public.my_role() = 'market' and public.is_verified());

create or replace function public.respond_order(oid uuid, new_status text, reply_text text default null) returns void
language plpgsql security definer set search_path = public as $$
declare o public.market_orders;
begin
  if public.my_role() <> 'admin' then raise exception 'Only a farm admin can answer requests'; end if;
  if new_status not in ('accepted','declined','fulfilled') then raise exception 'Bad status'; end if;
  select * into o from public.market_orders where id = oid;
  if o.id is null or not (o.org_id = public.my_org() or o.org_id is null) then raise exception 'Request not found'; end if;
  update public.market_orders set status = new_status, reply = coalesce(nullif(trim(reply_text), ''), reply),
    org_id = coalesce(org_id, public.my_org()), updated_at = now() where id = oid;
end $$;

create or replace function public.cancel_order(oid uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  update public.market_orders set status = 'cancelled', updated_at = now()
  where id = oid and buyer_id = auth.uid() and status in ('open','accepted');
end $$;

create or replace function public.t_order_new() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.notifications (user_id, kind, title, body, url)
  select id, 'market', 'New buyer request: ' || new.crop, new.qty_kg || ' kg wanted by ' || coalesce(new.buyer_name, 'a buyer'), '?v=market'
  from public.profiles where role = 'admin' and (new.org_id is null or org_id = new.org_id);
  return new;
end $$;
drop trigger if exists trg_order_new on public.market_orders;
create trigger trg_order_new after insert on public.market_orders for each row execute function public.t_order_new();

create or replace function public.t_order_upd() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status is distinct from old.status and new.status in ('accepted','declined','fulfilled') then
    insert into public.notifications (user_id, kind, title, body, url)
    values (new.buyer_id, 'market', 'Your request was ' || new.status, new.crop || ', ' || new.qty_kg || ' kg', '?v=market');
  end if;
  return new;
end $$;
drop trigger if exists trg_order_upd on public.market_orders;
create trigger trg_order_upd after update on public.market_orders for each row execute function public.t_order_upd();

-- 4. Platform admin tools: user list with buyer approval, change roles, approve buyers
drop function if exists public.platform_users();
create function public.platform_users() returns table (
  id uuid, full_name text, email text, phone text, org_name text, role text,
  created_at timestamptz, last_sign_in timestamptz, verified boolean, business text)
language plpgsql security definer set search_path = public as $$
begin
  perform public.platform_guard();
  return query select p.id, p.full_name, coalesce(p.email, u.email::text), p.phone, o.name, p.role,
    u.created_at, u.last_sign_in_at, p.verified, p.business
  from public.profiles p join auth.users u on u.id = p.id left join public.organizations o on o.id = p.org_id
  order by u.created_at desc;
end $$;

create or replace function public.platform_set_verified(uid uuid, v boolean) returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.platform_guard();
  update public.profiles set verified = v where id = uid and role = 'market';
  insert into public.notifications (user_id, kind, title, body, url)
  values (uid, 'market', case when v then 'Your buyer account is approved' else 'Your buyer account was paused' end,
          case when v then 'You can now see available produce.' else 'Contact PlotTag for details.' end, '?v=market');
end $$;

create or replace function public.platform_set_role(uid uuid, new_role text) returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.platform_guard();
  if new_role not in ('farmer','officer','admin') then raise exception 'Bad role'; end if;
  update public.profiles set role = new_role where id = uid and org_id is not null;
end $$;

-- 5. Extension officers can post notices (advisories) to their space; they can delete their own
drop policy if exists n_insert on public.notices;
drop policy if exists n_delete on public.notices;
create policy n_insert on public.notices for insert with check (
  (org_id is null and public.is_platform_admin())
  or (org_id = public.my_org() and public.my_role() in ('admin','officer')));
create policy n_delete on public.notices for delete using (
  (org_id is null and public.is_platform_admin())
  or (org_id = public.my_org() and (public.my_role() = 'admin' or created_by = auth.uid())));

-- 6. Permissions
grant select, insert, update, delete on public.listings, public.market_orders to authenticated;
grant execute on all functions in schema public to authenticated;
