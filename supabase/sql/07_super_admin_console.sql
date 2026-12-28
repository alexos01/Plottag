-- PlotTag v8: super admin console and support desk. Run after 06. Keeps your data.

-- 1. Deleting a person must never fail because of their records
alter table public.records alter column created_by drop not null;
alter table public.records drop constraint if exists records_created_by_fkey;
alter table public.records add constraint records_created_by_fkey foreign key (created_by) references public.profiles(id) on delete set null;

-- 2. Suspended flag (login is also blocked in auth)
alter table public.profiles add column if not exists suspended boolean not null default false;

-- 3. Support team: people who can answer PlotTag support requests but are not full admins
create table if not exists public.support_agents (
  user_id uuid primary key references auth.users(id) on delete cascade,
  added_by uuid, created_at timestamptz not null default now());
alter table public.support_agents enable row level security;
create or replace function public.is_support_agent() returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.support_agents where user_id = auth.uid()) $$;

-- 4. Support requests remember who sent them (name, email, phone) so you can call or WhatsApp
alter table public.tickets add column if not exists by_name text, add column if not exists by_email text, add column if not exists by_phone text;
create or replace function public.t_ticket_fill() returns trigger language plpgsql security definer set search_path = public as $$
begin
  select coalesce(full_name, email), email, phone into new.by_name, new.by_email, new.by_phone from public.profiles where id = new.created_by;
  return new;
end $$;
drop trigger if exists trg_ticket_fill on public.tickets;
create trigger trg_ticket_fill before insert on public.tickets for each row execute function public.t_ticket_fill();

create or replace function public.can_see_ticket(tid uuid) returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.tickets t where t.id = tid and (
     t.created_by = auth.uid() or public.is_platform_admin()
     or (t.route = 'platform' and public.is_support_agent())
     or (t.route = 'org' and t.org_id = public.my_org() and public.is_staff()))) $$;

drop policy if exists t_read on public.tickets;
drop policy if exists t_update on public.tickets;
create policy t_read on public.tickets for select using (
  created_by = auth.uid() or public.is_platform_admin()
  or (route = 'platform' and public.is_support_agent())
  or (route = 'org' and org_id = public.my_org() and public.is_staff()));
create policy t_update on public.tickets for update
  using (public.is_platform_admin() or (route = 'platform' and public.is_support_agent()) or (route = 'org' and org_id = public.my_org() and public.is_staff()))
  with check (public.is_platform_admin() or public.is_support_agent() or (org_id = public.my_org() and public.is_staff()));

create or replace function public.t_ticket_new() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.route = 'platform' then
    insert into public.notifications (user_id, kind, title, body, url)
    select u, 'support', 'New support request', new.subject, '?v=inbox'
    from (select user_id as u from public.platform_admins union select user_id from public.support_agents) x where u <> new.created_by;
  else
    insert into public.notifications (user_id, kind, title, body, url)
    select id, 'support', 'New request from a farmer', new.subject, '?v=inbox' from public.profiles
    where org_id = new.org_id and role in ('officer','admin') and id <> new.created_by;
  end if;
  return new;
end $$;

-- 5. The super admin can read spaces (to see invite codes)
drop policy if exists org_platform_read on public.organizations;
create policy org_platform_read on public.organizations for select using (public.is_platform_admin());

-- 6. Activity log of everything the super admin and support team do
create table if not exists public.audit_log (
  id bigserial primary key, actor_id uuid, actor_name text,
  action text not null, target text, detail text, created_at timestamptz not null default now());
alter table public.audit_log enable row level security;
drop policy if exists al_read on public.audit_log;
create policy al_read on public.audit_log for select using (public.is_platform_admin());
create or replace function public.audit(a text, t text, d text default null) returns void language plpgsql security definer set search_path = public as $$
begin
  if not (public.is_platform_admin() or public.is_support_agent()) then return; end if;
  insert into public.audit_log (actor_id, actor_name, action, target, detail)
  values (auth.uid(), (select coalesce(full_name, email) from public.profiles where id = auth.uid()), a, t, d);
end $$;

-- 7. Super admin tools
create or replace function public.platform_stats() returns json language plpgsql security definer set search_path = public as $$
begin
  perform public.platform_guard();
  return json_build_object(
    'users', (select count(*) from public.profiles), 'orgs', (select count(*) from public.organizations),
    'plots', (select count(*) from public.plots), 'records', (select count(*) from public.records),
    'open_tickets', (select count(*) from public.tickets where status <> 'resolved'),
    'unassigned', (select count(*) from public.tickets where status = 'open'),
    'pending_buyers', (select count(*) from public.profiles where role = 'market' and not verified),
    'pending_payments', (select count(*) from public.invoices where status = 'submitted'),
    'new_7d', (select count(*) from auth.users where created_at > now() - interval '7 days'),
    'new_30d', (select count(*) from auth.users where created_at > now() - interval '30 days'),
    'suspended', (select count(*) from public.profiles where suspended));
end $$;

drop function if exists public.platform_orgs();
create function public.platform_orgs() returns table (id uuid, name text, created_at timestamptz, members bigint, plots bigint, records bigint, plan text, billing_status text, trial_ends date, join_code text)
language plpgsql security definer set search_path = public as $$
begin
  perform public.platform_guard();
  return query select o.id, o.name, o.created_at,
    (select count(*) from public.profiles p where p.org_id = o.id), (select count(*) from public.plots pl where pl.org_id = o.id),
    (select count(*) from public.records r where r.org_id = o.id), o.plan, o.billing_status, o.trial_ends, o.join_code
  from public.organizations o order by o.created_at desc;
end $$;

drop function if exists public.platform_users();
create function public.platform_users() returns table (id uuid, full_name text, email text, phone text, org_name text, role text, created_at timestamptz, last_sign_in timestamptz, verified boolean, business text, suspended boolean)
language plpgsql security definer set search_path = public as $$
begin
  perform public.platform_guard();
  return query select p.id, p.full_name, coalesce(p.email, u.email::text), p.phone, o.name, p.role, u.created_at, u.last_sign_in_at, p.verified, p.business, p.suspended
  from public.profiles p join auth.users u on u.id = p.id left join public.organizations o on o.id = p.org_id order by u.created_at desc;
end $$;

create or replace function public.platform_user_stats(uid uuid) returns json language plpgsql security definer set search_path = public as $$
begin
  perform public.platform_guard();
  return json_build_object('plots', (select count(*) from public.plots where owner_id = uid), 'records', (select count(*) from public.records where created_by = uid));
end $$;

create or replace function public.platform_update_profile(uid uuid, n text, ph text) returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.platform_guard();
  update public.profiles set full_name = coalesce(nullif(trim(n), ''), full_name), phone = nullif(trim(coalesce(ph, '')), '') where id = uid;
  perform public.audit('edited profile of', (select email from public.profiles where id = uid));
end $$;

create or replace function public.platform_set_role(uid uuid, new_role text) returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.platform_guard();
  if new_role not in ('farmer','officer','admin') then raise exception 'Bad role'; end if;
  update public.profiles set role = new_role where id = uid and org_id is not null;
  perform public.audit('set role ' || new_role || ' for', (select email from public.profiles where id = uid));
end $$;

create or replace function public.platform_move_user(uid uuid, oid uuid, new_role text default 'farmer') returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.platform_guard();
  if exists (select 1 from public.profiles where id = uid and role = 'market') then raise exception 'Buyers cannot be moved into a farm space'; end if;
  update public.plots set owner_id = null where owner_id = uid and (oid is null or org_id <> oid);
  if oid is null then
    update public.profiles set org_id = null, role = 'farmer' where id = uid;
  else
    if new_role not in ('farmer','officer','admin') then raise exception 'Bad role'; end if;
    update public.profiles set org_id = oid, role = new_role where id = uid;
  end if;
  perform public.audit('moved', (select email from public.profiles where id = uid), (select name from public.organizations where id = oid));
end $$;

create or replace function public.platform_set_verified(uid uuid, v boolean) returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.platform_guard();
  update public.profiles set verified = v where id = uid and role = 'market';
  insert into public.notifications (user_id, kind, title, body, url)
  values (uid, 'market', case when v then 'Your buyer account is approved' else 'Your buyer account was paused' end,
          case when v then 'You can now see available produce.' else 'Contact PlotTag for details.' end, '?v=market');
  perform public.audit(case when v then 'approved buyer' else 'paused buyer' end, (select email from public.profiles where id = uid));
end $$;

create or replace function public.platform_suspend_user(uid uuid, s boolean) returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.platform_guard();
  if exists (select 1 from public.platform_admins where user_id = uid) then raise exception 'Cannot suspend a super admin'; end if;
  update auth.users set banned_until = case when s then now() + interval '100 years' else null end where id = uid;
  update public.profiles set suspended = s where id = uid;
  perform public.audit(case when s then 'suspended' else 'unsuspended' end, (select email from public.profiles where id = uid));
end $$;

drop function if exists public.platform_remove_user(uuid);
create function public.platform_remove_user(uid uuid, wipe boolean default false) returns void language plpgsql security definer set search_path = public as $$
declare em text;
begin
  perform public.platform_guard();
  if exists (select 1 from public.platform_admins where user_id = uid) then raise exception 'Cannot remove a super admin'; end if;
  select email into em from public.profiles where id = uid;
  if wipe then
    delete from public.records where created_by = uid;
    delete from public.listings where created_by = uid;
    delete from public.plots where owner_id = uid;
  end if;
  perform public.audit(case when wipe then 'deleted account and data of' else 'deleted account of' end, em);
  delete from auth.users where id = uid;
end $$;

create or replace function public.platform_rename_org(oid uuid, new_name text) returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.platform_guard();
  update public.organizations set name = trim(new_name) where id = oid;
  perform public.audit('renamed space', trim(new_name));
end $$;

create or replace function public.platform_new_code(oid uuid) returns text language plpgsql security definer set search_path = public as $$
declare c text := substr(md5(random()::text || clock_timestamp()::text), 1, 8);
begin
  perform public.platform_guard();
  update public.organizations set join_code = c where id = oid;
  perform public.audit('new invite code for', (select name from public.organizations where id = oid));
  return c;
end $$;

create or replace function public.platform_delete_org(oid uuid) returns void language plpgsql security definer set search_path = public as $$
declare nm text;
begin
  perform public.platform_guard();
  select name into nm from public.organizations where id = oid;
  perform public.audit('deleted space', nm);
  delete from public.organizations where id = oid;
end $$;

create or replace function public.platform_set_billing(o_id uuid, new_plan text, new_status text, new_trial date) returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.platform_guard();
  update public.organizations set plan = new_plan, billing_status = new_status, trial_ends = new_trial where id = o_id;
  perform public.audit('changed plan to ' || new_plan || ' for', (select name from public.organizations where id = o_id));
end $$;

create or replace function public.platform_add_agent(agent_email text) returns void language plpgsql security definer set search_path = public as $$
declare u uuid;
begin
  perform public.platform_guard();
  select id into u from auth.users where lower(email) = lower(trim(agent_email));
  if u is null then raise exception 'No account with that email. Ask them to sign up first.'; end if;
  insert into public.support_agents (user_id, added_by) values (u, auth.uid()) on conflict do nothing;
  insert into public.notifications (user_id, kind, title, body, url)
  values (u, 'support', 'You joined the PlotTag support team', 'Open the Support desk from your menu.', '?v=inbox');
  perform public.audit('added to support team', trim(agent_email));
end $$;

create or replace function public.platform_remove_agent(uid uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.platform_guard();
  delete from public.support_agents where user_id = uid;
  perform public.audit('removed from support team', (select email from public.profiles where id = uid));
end $$;

create or replace function public.platform_agents() returns table (user_id uuid, full_name text, email text, added timestamptz, open_cases bigint)
language plpgsql security definer set search_path = public as $$
begin
  perform public.platform_guard();
  return query select a.user_id, p.full_name, p.email, a.created_at,
    (select count(*) from public.tickets t where t.assigned_to = a.user_id and t.status <> 'resolved')
  from public.support_agents a left join public.profiles p on p.id = a.user_id order by a.created_at;
end $$;

-- 8. Permissions
grant select on public.audit_log to authenticated;
grant execute on all functions in schema public to authenticated;
