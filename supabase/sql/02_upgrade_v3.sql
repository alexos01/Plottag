-- PlotTag v3 upgrade. Keeps all your data. Run ALL of this once in Supabase > SQL Editor (New query).

-- 1. Billing fields for future use
alter table public.organizations
  add column if not exists plan text not null default 'free',
  add column if not exists billing_status text not null default 'trial',
  add column if not exists trial_ends date default (current_date + 30),
  add column if not exists billing_notes text;

-- 2. Platform admins (the app owner). Nobody can read or write this table from the app.
create table if not exists public.platform_admins (user_id uuid primary key references auth.users(id) on delete cascade);
alter table public.platform_admins enable row level security;
revoke all on public.platform_admins from anon, authenticated;

create or replace function public.is_platform_admin() returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.platform_admins where user_id = auth.uid()) $$;
create or replace function public.platform_guard() returns void language plpgsql security definer set search_path = public
as $$ begin if not public.is_platform_admin() then raise exception 'Platform admins only'; end if; end $$;

-- 3. Only admins may edit existing plots (farmers can still add plots and log work)
drop policy if exists plots_update on public.plots;
create policy plots_update on public.plots for update
  using (org_id = public.my_org() and public.my_role() = 'admin') with check (org_id = public.my_org());

-- 4. Platform admins can see every profile
drop policy if exists prof_platform_read on public.profiles;
create policy prof_platform_read on public.profiles for select using (public.is_platform_admin());

-- 5. Help lines shown to every user
create table if not exists public.global_contacts (
  id uuid primary key default gen_random_uuid(),
  name text not null, specialty text, phone text not null, area text
);
alter table public.global_contacts enable row level security;
drop policy if exists gc_read on public.global_contacts;
drop policy if exists gc_admin on public.global_contacts;
create policy gc_read on public.global_contacts for select using (auth.uid() is not null);
create policy gc_admin on public.global_contacts for all using (public.is_platform_admin()) with check (public.is_platform_admin());

-- 6. Notices (org_id null = sent to everyone)
create table if not exists public.notices (
  id uuid primary key default gen_random_uuid(),
  org_id uuid references public.organizations(id) on delete cascade,
  title text not null, body text not null,
  created_by uuid default auth.uid() references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
alter table public.notices enable row level security;
drop policy if exists n_read on public.notices;
drop policy if exists n_insert on public.notices;
drop policy if exists n_delete on public.notices;
create policy n_read on public.notices for select using (org_id is null or org_id = public.my_org());
create policy n_insert on public.notices for insert with check (
  (org_id is null and public.is_platform_admin()) or (org_id = public.my_org() and public.my_role() = 'admin'));
create policy n_delete on public.notices for delete using (
  (org_id is null and public.is_platform_admin()) or (org_id = public.my_org() and public.my_role() = 'admin'));

-- 7. Support requests handed to a person
create table if not exists public.tickets (
  id uuid primary key default gen_random_uuid(),
  org_id uuid references public.organizations(id) on delete cascade,
  created_by uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  subject text not null,
  category text not null check (category in ('crop','app','billing')),
  route text not null default 'org' check (route in ('org','platform')),
  status text not null default 'open' check (status in ('open','assigned','resolved')),
  assigned_to uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.ticket_messages (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references public.tickets(id) on delete cascade,
  sender_id uuid references public.profiles(id) on delete set null,
  sender_role text not null check (sender_role in ('user','bot','staff','support')),
  body text not null,
  created_at timestamptz not null default clock_timestamp()
);
alter table public.tickets enable row level security;
alter table public.ticket_messages enable row level security;

create or replace function public.can_see_ticket(tid uuid) returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.tickets t where t.id = tid and (
     t.created_by = auth.uid() or public.is_platform_admin()
     or (t.route = 'org' and t.org_id = public.my_org() and public.is_staff()))) $$;

drop policy if exists t_read on public.tickets;
drop policy if exists t_insert on public.tickets;
drop policy if exists t_update on public.tickets;
drop policy if exists tm_read on public.ticket_messages;
drop policy if exists tm_insert on public.ticket_messages;
create policy t_read on public.tickets for select using (
  created_by = auth.uid() or public.is_platform_admin() or (route = 'org' and org_id = public.my_org() and public.is_staff()));
create policy t_insert on public.tickets for insert with check (created_by = auth.uid());
create policy t_update on public.tickets for update
  using (public.is_platform_admin() or (route = 'org' and org_id = public.my_org() and public.is_staff()))
  with check (public.is_platform_admin() or (org_id = public.my_org() and public.is_staff()));
create policy tm_read on public.ticket_messages for select using (public.can_see_ticket(ticket_id));
create policy tm_insert on public.ticket_messages for insert with check (sender_id = auth.uid() and public.can_see_ticket(ticket_id));

-- 8. Visitor view: anyone with the QR link can read a limited, read-only summary (location rounded to about 100 m)
create or replace function public.public_plot(pid uuid) returns json language sql stable security definer set search_path = public
as $$
  select json_build_object(
    'id', p.id, 'code', p.code, 'name', p.name, 'crop', p.crop, 'area_m2', p.area_m2,
    'lat', round(p.lat::numeric, 3), 'lng', round(p.lng::numeric, 3),
    'soil_type', p.soil_type, 'drainage', p.drainage, 'irrigation', p.irrigation, 'goal', p.goal, 'photo_url', p.photo_url,
    'org_name', o.name,
    'owner_name', case when pr.full_name like '%@%' then split_part(pr.full_name, '@', 1) else pr.full_name end,
    'records', coalesce((select json_agg(x) from (
        select r.type, r.item, r.qty, r.rec_date from public.records r
        where r.plot_id = p.id and r.status = 'done' order by r.rec_date desc limit 15) x), '[]'::json))
  from public.plots p join public.organizations o on o.id = p.org_id
  left join public.profiles pr on pr.id = p.owner_id where p.id = pid
$$;

-- 9. Platform admin tools
create or replace function public.platform_stats() returns json language plpgsql security definer set search_path = public as $$
begin
  perform public.platform_guard();
  return json_build_object(
    'users', (select count(*) from public.profiles), 'orgs', (select count(*) from public.organizations),
    'plots', (select count(*) from public.plots), 'records', (select count(*) from public.records),
    'open_tickets', (select count(*) from public.tickets where status <> 'resolved' and route = 'platform'),
    'new_users_30d', (select count(*) from auth.users where created_at > now() - interval '30 days'));
end $$;

create or replace function public.platform_orgs() returns table (id uuid, name text, created_at timestamptz, members bigint, plots bigint, records bigint, plan text, billing_status text, trial_ends date)
language plpgsql security definer set search_path = public as $$
begin
  perform public.platform_guard();
  return query select o.id, o.name, o.created_at,
    (select count(*) from public.profiles p where p.org_id = o.id),
    (select count(*) from public.plots pl where pl.org_id = o.id),
    (select count(*) from public.records r where r.org_id = o.id),
    o.plan, o.billing_status, o.trial_ends
  from public.organizations o order by o.created_at desc;
end $$;

create or replace function public.platform_users() returns table (id uuid, full_name text, email text, phone text, org_name text, role text, created_at timestamptz, last_sign_in timestamptz)
language plpgsql security definer set search_path = public as $$
begin
  perform public.platform_guard();
  return query select p.id, p.full_name, coalesce(p.email, u.email::text), p.phone, o.name, p.role, u.created_at, u.last_sign_in_at
  from public.profiles p join auth.users u on u.id = p.id left join public.organizations o on o.id = p.org_id
  order by u.created_at desc;
end $$;

create or replace function public.platform_remove_user(uid uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.platform_guard();
  if exists (select 1 from public.platform_admins where user_id = uid) then raise exception 'Cannot remove a platform admin'; end if;
  delete from auth.users where id = uid;
end $$;

create or replace function public.platform_set_billing(o_id uuid, new_plan text, new_status text, new_trial date) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public.platform_guard();
  update public.organizations set plan = new_plan, billing_status = new_status, trial_ends = new_trial where id = o_id;
end $$;

-- 10. Permissions (row security above still decides who sees what)
grant select, insert, update, delete on public.notices, public.tickets, public.ticket_messages, public.global_contacts to authenticated;
grant execute on all functions in schema public to authenticated;
grant execute on function public.public_plot(uuid) to anon;

-- 11. Make YOURSELF the platform admin: put your login email in here and run just this line.
-- insert into public.platform_admins (user_id) select id from auth.users where lower(email) = lower('you@example.com');
