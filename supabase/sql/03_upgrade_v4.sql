-- PlotTag v4 upgrade (run AFTER schema_v3_upgrade.sql). Keeps your data. Paste all, New query, Run.

-- 1. App settings (the platform admin edits these in the app)
create table if not exists public.app_settings (key text primary key, value text);
alter table public.app_settings enable row level security;
drop policy if exists as_read on public.app_settings;
drop policy if exists as_write on public.app_settings;
create policy as_read on public.app_settings for select using (auth.uid() is not null);
create policy as_write on public.app_settings for all using (public.is_platform_admin()) with check (public.is_platform_admin());
insert into public.app_settings (key, value) values
  ('billing_enabled','false'), ('currency','SZL'), ('ai_enabled','true'), ('ai_daily_limit','3'),
  ('payment_instructions','Pay by MTN MoMo to [your number], then type the transaction ID from the SMS below.')
on conflict (key) do nothing;
create or replace function public.setting(k text) returns text language sql stable security definer set search_path = public
as $$ select value from public.app_settings where key = k $$;

-- 2. Plans. While billing_enabled = false, nobody is charged and no limits apply.
create table if not exists public.plans (
  key text primary key, name text not null, price numeric not null default 0,
  max_plots int not null default 9999, max_members int not null default 9999, perks text);
alter table public.plans enable row level security;
drop policy if exists pl_read on public.plans;
drop policy if exists pl_write on public.plans;
create policy pl_read on public.plans for select using (auth.uid() is not null);
create policy pl_write on public.plans for all using (public.is_platform_admin()) with check (public.is_platform_admin());
insert into public.plans (key, name, price, max_plots, max_members, perks) values
  ('free','Free',0,10,5,'Everything you need to start'),
  ('basic','Basic',99,50,25,'More plots and farmers'),
  ('pro','Pro',299,9999,9999,'Unlimited plots and farmers')
on conflict (key) do nothing;
alter table public.organizations add column if not exists period_end date;

create or replace function public.org_plan(oid uuid) returns public.plans language sql stable security definer set search_path = public
as $$ select p.* from public.plans p join public.organizations o on o.id = oid
      where p.key = case when o.plan <> 'free' and (o.billing_status in ('past_due','cancelled')
            or (o.period_end is not null and o.period_end < current_date)) then 'free' else o.plan end $$;

create or replace function public.enforce_plot_limit() returns trigger language plpgsql security definer set search_path = public as $$
declare lim int;
begin
  if public.setting('billing_enabled') = 'true' then
    select max_plots into lim from public.org_plan(new.org_id);
    if (select count(*) from public.plots where org_id = new.org_id) >= coalesce(lim, 9999) then
      raise exception 'Plot limit reached for your plan. Upgrade in Billing.'; end if;
  end if;
  return new;
end $$;
drop trigger if exists plots_limit on public.plots;
create trigger plots_limit before insert on public.plots for each row execute function public.enforce_plot_limit();

create or replace function public.join_org(code text, my_phone text default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare o uuid; lim int;
begin
  if public.my_org() is not null then raise exception 'You already belong to an organisation'; end if;
  select id into o from public.organizations where lower(join_code) = lower(trim(code));
  if o is null then raise exception 'Invalid invite code'; end if;
  if public.setting('billing_enabled') = 'true' then
    select max_members into lim from public.org_plan(o);
    if (select count(*) from public.profiles where org_id = o) >= coalesce(lim, 9999) then
      raise exception 'This space has reached its member limit. Ask the admin to upgrade.'; end if;
  end if;
  update public.profiles set org_id = o, role = 'farmer', phone = coalesce(my_phone, phone) where id = auth.uid();
  return o;
end $$;

-- 3. Invoices and manual payment confirmation (MTN MoMo or any method; confirm in the Platform admin tab)
create table if not exists public.invoices (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  plan text not null, amount numeric not null, currency text not null default 'SZL',
  reference text unique not null,
  status text not null default 'pending' check (status in ('pending','submitted','paid','rejected')),
  payer_ref text, created_by uuid default auth.uid(),
  created_at timestamptz not null default now(), paid_at timestamptz);
alter table public.invoices enable row level security;
drop policy if exists inv_read on public.invoices;
create policy inv_read on public.invoices for select using (
  (org_id = public.my_org() and public.my_role() = 'admin') or public.is_platform_admin());

create or replace function public.create_invoice(plan_key text) returns json language plpgsql security definer set search_path = public as $$
declare p public.plans; inv public.invoices;
begin
  if public.my_role() <> 'admin' then raise exception 'Only the space admin can do this'; end if;
  select * into p from public.plans where key = plan_key;
  if p.key is null or p.price <= 0 then raise exception 'That plan cannot be purchased'; end if;
  insert into public.invoices (org_id, plan, amount, currency, reference)
  values (public.my_org(), p.key, p.price, coalesce(public.setting('currency'),'SZL'), 'PT' || upper(substr(md5(random()::text), 1, 6)))
  returning * into inv;
  return row_to_json(inv);
end $$;

create or replace function public.submit_payment(inv uuid, txn text) returns void language plpgsql security definer set search_path = public as $$
begin
  if public.my_role() <> 'admin' then raise exception 'Only the space admin can do this'; end if;
  update public.invoices set status = 'submitted', payer_ref = trim(txn)
  where id = inv and org_id = public.my_org() and status in ('pending','submitted');
end $$;

create or replace function public.platform_confirm_invoice(inv uuid, ok boolean) returns void language plpgsql security definer set search_path = public as $$
declare i public.invoices;
begin
  perform public.platform_guard();
  select * into i from public.invoices where id = inv;
  if i.id is null then raise exception 'Invoice not found'; end if;
  if ok then
    update public.invoices set status = 'paid', paid_at = now() where id = inv;
    update public.organizations set plan = i.plan, billing_status = 'active',
      period_end = greatest(coalesce(period_end, current_date), current_date) + 30 where id = i.org_id;
    insert into public.notifications (user_id, kind, title, body, url)
      select id, 'billing', 'Payment received', 'Thank you. Your ' || i.plan || ' plan is active.', '?v=bill'
      from public.profiles where org_id = i.org_id and role = 'admin';
  else
    update public.invoices set status = 'rejected' where id = inv;
    insert into public.notifications (user_id, kind, title, body, url)
      select id, 'billing', 'Payment not confirmed', 'We could not confirm invoice ' || i.reference || '. Check the transaction ID.', '?v=bill'
      from public.profiles where org_id = i.org_id and role = 'admin';
  end if;
end $$;

-- 4. Keep AI use low: a daily limit per user, set in app_settings
create table if not exists public.ai_usage (user_id uuid not null, day date not null, n int not null default 0, primary key (user_id, day));
alter table public.ai_usage enable row level security;
create or replace function public.ai_take() returns boolean language plpgsql security definer set search_path = public as $$
declare lim int := coalesce(nullif(public.setting('ai_daily_limit'), '')::int, 3); used int;
begin
  if coalesce(public.setting('ai_enabled'), 'true') <> 'true' then return false; end if;
  insert into public.ai_usage (user_id, day, n) values (auth.uid(), current_date, 0) on conflict do nothing;
  update public.ai_usage set n = n + 1 where user_id = auth.uid() and day = current_date and n < lim returning n into used;
  return used is not null;
end $$;

-- 5. Notifications and push subscriptions
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  endpoint text unique not null, p256dh text not null, auth text not null, created_at timestamptz not null default now());
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text, title text not null, body text, url text, dedupe text,
  created_at timestamptz not null default now(), read_at timestamptz, pushed_at timestamptz,
  unique (user_id, dedupe));
alter table public.records add column if not exists notified_on date;
alter table public.push_subscriptions enable row level security;
alter table public.notifications enable row level security;
drop policy if exists ps_own on public.push_subscriptions;
drop policy if exists nt_read on public.notifications;
drop policy if exists nt_update on public.notifications;
create policy ps_own on public.push_subscriptions for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy nt_read on public.notifications for select using (user_id = auth.uid());
create policy nt_update on public.notifications for update using (user_id = auth.uid()) with check (user_id = auth.uid());

-- 6. Things that happen automatically create a notification (the Edge Function "notify" pushes them to phones)
create or replace function public.t_notice() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.notifications (user_id, kind, title, body, url)
  select p.id, 'notice', new.title, left(new.body, 160), '?v=notes' from public.profiles p where new.org_id is null or p.org_id = new.org_id;
  return new;
end $$;
drop trigger if exists trg_notice on public.notices;
create trigger trg_notice after insert on public.notices for each row execute function public.t_notice();

create or replace function public.t_ticket_new() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.route = 'platform' then
    insert into public.notifications (user_id, kind, title, body, url)
    select user_id, 'support', 'New support request', new.subject, '?v=inbox' from public.platform_admins;
  else
    insert into public.notifications (user_id, kind, title, body, url)
    select id, 'support', 'New request from a farmer', new.subject, '?v=inbox' from public.profiles
    where org_id = new.org_id and role in ('officer','admin') and id <> new.created_by;
  end if;
  return new;
end $$;
drop trigger if exists trg_ticket_new on public.tickets;
create trigger trg_ticket_new after insert on public.tickets for each row execute function public.t_ticket_new();

create or replace function public.t_ticket_upd() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.assigned_to is not null and new.assigned_to is distinct from old.assigned_to then
    insert into public.notifications (user_id, kind, title, body, url) values (new.created_by, 'support', 'Your request was picked up', new.subject, './');
  end if;
  if new.status = 'resolved' and old.status <> 'resolved' then
    insert into public.notifications (user_id, kind, title, body, url) values (new.created_by, 'support', 'Your request was resolved', new.subject, './');
  end if;
  return new;
end $$;
drop trigger if exists trg_ticket_upd on public.tickets;
create trigger trg_ticket_upd after update on public.tickets for each row execute function public.t_ticket_upd();

create or replace function public.t_ticket_msg() returns trigger language plpgsql security definer set search_path = public as $$
declare t public.tickets;
begin
  select * into t from public.tickets where id = new.ticket_id;
  if new.sender_role in ('staff','support') then
    insert into public.notifications (user_id, kind, title, body, url) values (t.created_by, 'support', 'New reply to your request', left(new.body, 140), './');
  elsif new.sender_role = 'user' and t.assigned_to is not null and t.assigned_to <> new.sender_id then
    insert into public.notifications (user_id, kind, title, body, url) values (t.assigned_to, 'support', 'Farmer replied', left(new.body, 140), '?v=inbox');
  end if;
  return new;
end $$;
drop trigger if exists trg_ticket_msg on public.ticket_messages;
create trigger trg_ticket_msg after insert on public.ticket_messages for each row execute function public.t_ticket_msg();

create or replace function public.t_profile_upd() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.role is distinct from old.role and new.org_id is not null then
    insert into public.notifications (user_id, kind, title, body, url) values (new.id, 'account', 'Your role changed', 'You are now: ' || new.role, './');
  end if;
  if old.org_id is null and new.org_id is not null and new.role = 'farmer' then
    insert into public.notifications (user_id, kind, title, body, url)
    select id, 'team', 'New member joined', coalesce(new.full_name, new.email) || ' joined your space', '?v=team'
    from public.profiles where org_id = new.org_id and role = 'admin' and id <> new.id;
  end if;
  return new;
end $$;
drop trigger if exists trg_profile_upd on public.profiles;
create trigger trg_profile_upd after update on public.profiles for each row execute function public.t_profile_upd();

create or replace function public.t_harvest_check() returns trigger language plpgsql security definer set search_path = public as $$
declare owner uuid; nm text;
begin
  if new.type = 'harvest' and new.status = 'done' and exists (
      select 1 from public.records i where i.plot_id = new.plot_id and i.type = 'input' and i.status = 'done' and i.safe_days > 0
      and new.rec_date >= i.rec_date and new.rec_date < i.rec_date + i.safe_days) then
    select owner_id, coalesce(name, code) into owner, nm from public.plots where id = new.plot_id;
    insert into public.notifications (user_id, kind, title, body, url)
    select distinct u, 'alert', 'Harvest too soon after spraying', 'Plot ' || nm || ': this harvest is inside a safe-harvest period.', '?v=dash'
    from unnest(array[owner, new.created_by]) u where u is not null;
  end if;
  return new;
end $$;
drop trigger if exists trg_harvest on public.records;
create trigger trg_harvest after insert on public.records for each row execute function public.t_harvest_check();

-- 7. Permissions
grant select, insert, update, delete on public.app_settings, public.plans, public.invoices, public.push_subscriptions, public.notifications to authenticated;
grant execute on all functions in schema public to authenticated;

-- 8. SCHEDULES (do in the dashboard: Integrations > Cron). Two jobs that call the Edge Function "notify":
--    every minute   : POST .../functions/v1/notify            (sends waiting notifications to phones)
--    daily 04:00 UTC: POST .../functions/v1/notify?mode=remind (watering, frost, heat, rain, harvest and due-job reminders)
--    Both need the header  x-cron-secret: <your CRON_SECRET>
