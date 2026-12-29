-- PlotTag v11: speed and security. Run after 10. Keeps your data. Safe to run twice.

-- ============ PART 1: SPEED ============
-- 1. Indexes. Every screen asks for "my space" or "mine, newest first"; without these the database reads whole tables.
alter table public.tickets add column if not exists escalated_by uuid references public.profiles(id) on delete set null;
create index if not exists profiles_org on public.profiles (org_id);
create index if not exists plots_owner on public.plots (owner_id);
create index if not exists records_org_date on public.records (org_id, rec_date desc, id);
create index if not exists records_plot_date on public.records (plot_id, rec_date desc);
create index if not exists records_created_by on public.records (created_by);
create index if not exists records_due on public.records (rec_date) where status = 'planned';
create index if not exists records_product on public.records (lower(trim(item))) where type = 'input' and status = 'done' and safe_days > 0;
create index if not exists ext_contacts_org on public.extension_contacts (org_id);
create index if not exists notices_org on public.notices (org_id, created_at desc);
create index if not exists tickets_org on public.tickets (org_id, created_at desc);
create index if not exists tickets_mine on public.tickets (created_by, created_at desc);
create index if not exists tickets_ext on public.tickets (ext_org_id, created_at desc) where ext_org_id is not null;
create index if not exists tickets_escalated on public.tickets (escalated_by) where escalated_by is not null;
create index if not exists tickets_newest on public.tickets (created_at desc);
create index if not exists tickets_assigned on public.tickets (assigned_to) where status <> 'resolved';
create index if not exists ticket_messages_thread on public.ticket_messages (ticket_id, created_at);
create index if not exists notifications_mine on public.notifications (user_id, created_at desc);
create index if not exists notifications_unsent on public.notifications (created_at) where pushed_at is null;
create index if not exists push_user on public.push_subscriptions (user_id);
create index if not exists listings_org on public.listings (org_id);
create index if not exists listings_newest on public.listings (created_at desc);
create index if not exists orders_org on public.market_orders (org_id, created_at desc);
create index if not exists orders_buyer on public.market_orders (buyer_id, created_at desc);
create index if not exists posts_org on public.posts (org_id, pinned desc, created_at desc);
create index if not exists posts_author on public.posts (author_id, created_at desc);
create index if not exists comments_post on public.comments (post_id, created_at);
create index if not exists comments_author on public.comments (author_id, created_at desc);
create index if not exists post_likes_user on public.post_likes (user_id);
create index if not exists kb_org on public.kb_articles (org_id);
create index if not exists library_org on public.library_items (org_id, created_at desc);
create index if not exists library_newest on public.library_items (created_at desc) where is_public;
create index if not exists invoices_org on public.invoices (org_id, created_at desc);
create index if not exists orgs_ext on public.organizations (ext_org_id) where ext_org_id is not null;
create index if not exists help_events_newest on public.help_events (created_at desc);
create index if not exists audit_newest on public.audit_log (created_at desc);

-- 2. "What changed since last time": lets phones download only new and edited records
alter table public.records add column if not exists updated_at timestamptz;
update public.records set updated_at = coalesce(created_at, now()) where updated_at is null;
alter table public.records alter column updated_at set default now(), alter column updated_at set not null;
create index if not exists records_org_changed on public.records (org_id, updated_at, id);
create or replace function public.t_touch() returns trigger language plpgsql set search_path = public as $$ begin new.updated_at := now(); return new; end $$;
drop trigger if exists trg_records_touch on public.records;
create trigger trg_records_touch before insert or update on public.records for each row execute function public.t_touch();

-- 3. Row rules. (select ...) makes Postgres look up who you are once per request instead of once per row.
--    Suspended people lose access at once, not when their login runs out.
create or replace function public.my_org() returns uuid language sql stable security definer set search_path = public
as $$ select org_id from public.profiles where id = auth.uid() and not suspended $$;
create or replace function public.my_role() returns text language sql stable security definer set search_path = public
as $$ select role from public.profiles where id = auth.uid() and not suspended $$;
create or replace function public.is_staff() returns boolean language sql stable security definer set search_path = public
as $$ select coalesce((select role in ('officer','admin') and not suspended from public.profiles where id = auth.uid()), false) $$;
create or replace function public.is_verified() returns boolean language sql stable security definer set search_path = public
as $$ select coalesce((select verified and not suspended from public.profiles where id = auth.uid()), false) $$;
create or replace function public.is_active() returns boolean language sql stable security definer set search_path = public
as $$ select coalesce((select not suspended from public.profiles where id = auth.uid()), false) $$;
create or replace function public.my_plots() returns setof uuid language sql stable security definer set search_path = public
as $$ select id from public.plots where owner_id = auth.uid() and org_id = public.my_org() $$;
create or replace function public.served_orgs() returns setof uuid language sql stable security definer set search_path = public
as $$ select id from public.organizations where ext_org_id = public.my_org() and public.is_staff() $$;

drop policy if exists prof_read on public.profiles;
create policy prof_read on public.profiles for select using (id = (select auth.uid()) or (org_id = (select public.my_org()) and (select public.is_staff())));
drop policy if exists prof_platform_read on public.profiles;
create policy prof_platform_read on public.profiles for select using ((select public.is_platform_admin()));

drop policy if exists plots_read on public.plots;
create policy plots_read on public.plots for select using (org_id = (select public.my_org()) and (owner_id = (select auth.uid()) or (select public.is_staff())));

drop policy if exists rec_read on public.records;
create policy rec_read on public.records for select using (org_id = (select public.my_org())
  and ((select public.is_staff()) or plot_id in (select public.my_plots())));

drop policy if exists nt_read on public.notifications;
create policy nt_read on public.notifications for select using (user_id = (select auth.uid()));
drop policy if exists nt_update on public.notifications;
create policy nt_update on public.notifications for update using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- "Escalate to PlotTag support" used to fail, because the person escalating lost sight of the ticket in the same moment
create or replace function public.t_escalate() returns trigger language plpgsql set search_path = public as $$
begin if new.route = 'platform' and old.route <> 'platform' then new.escalated_by := auth.uid(); end if; return new; end $$;
drop trigger if exists trg_escalate on public.tickets;
create trigger trg_escalate before update on public.tickets for each row execute function public.t_escalate();
create or replace function public.can_see_ticket(tid uuid) returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.tickets t where t.id = tid and (
     t.created_by = auth.uid() or t.escalated_by = auth.uid() or public.is_platform_admin()
     or (t.route = 'platform' and public.is_support_agent())
     or (t.route = 'org' and t.org_id = public.my_org() and public.is_staff())
     or (t.route = 'ext' and t.ext_org_id = public.my_org() and public.is_staff()))) $$;
drop policy if exists t_read on public.tickets;
create policy t_read on public.tickets for select using (
  created_by = (select auth.uid()) or escalated_by = (select auth.uid()) or (select public.is_platform_admin()) or (route = 'platform' and (select public.is_support_agent()))
  or (route = 'org' and org_id = (select public.my_org()) and (select public.is_staff()))
  or (route = 'ext' and ext_org_id = (select public.my_org()) and (select public.is_staff())));

drop policy if exists l_read on public.listings;
create policy l_read on public.listings for select using (org_id = (select public.my_org())
  or ((select public.my_role()) = 'market' and (select public.is_verified())) or (select public.is_platform_admin()));
drop policy if exists o_read on public.market_orders;
create policy o_read on public.market_orders for select using (buyer_id = (select auth.uid())
  or ((select public.my_role()) = 'admin' and (org_id = (select public.my_org()) or org_id is null)) or (select public.is_platform_admin()));

drop policy if exists p_read on public.posts;
create policy p_read on public.posts for select using (
  (select public.is_platform_admin()) or org_id in (select public.served_orgs())
  or (org_id = (select public.my_org()) and (not hidden or author_id = (select auth.uid()) or (select public.is_staff()))));
drop policy if exists kb_read on public.kb_articles;
create policy kb_read on public.kb_articles for select using ((select auth.uid()) is not null and (
  (status = 'approved' and (org_id is null or org_id = (select public.my_org()) or org_id = (select public.my_ext_org()) or org_id in (select public.served_orgs())))
  or (select public.is_platform_admin()) or (select public.is_support_agent())));
drop policy if exists lib_read on public.library_items;
create policy lib_read on public.library_items for select using ((select auth.uid()) is not null and (
  is_public or org_id = (select public.my_org()) or org_id = (select public.my_ext_org()) or (select public.is_platform_admin())));

-- 4. Shared learning. Before: every person who opened the app made the database read every record of every farm, three times.
--    Now the shared numbers are worked out at most once every 6 hours and kept here. Nobody can read or write this table directly.
create table if not exists public.learn_cache (kind text primary key, data jsonb not null default '[]', at timestamptz not null default now());
alter table public.learn_cache enable row level security;
revoke all on public.learn_cache from anon, authenticated;

-- One row per finished plot, for one space or (null) for all
create or replace function public.learn_crops(o uuid) returns table (crop text, n int, p25 numeric, med numeric, p75 numeric, avg_germ numeric, n_germ int, avg_yield_m2 numeric, spaces int)
language sql stable security definer set search_path = public as $$
  with pl as (
    select p.id plot_id, p.org_id, p.crop, p.area_m2, min(r.rec_date) planted
    from public.plots p join public.records r on r.plot_id = p.id and r.type = 'planting' and r.status = 'done'
    where p.crop is not null and (o is null or p.org_id = o) group by p.id),
  hv as (
    select pl.crop, pl.org_id, pl.area_m2, pl.planted, min(h.rec_date) first_h, sum(h.qty) total
    from pl join public.records h on h.plot_id = pl.plot_id and h.type = 'harvest' and h.status = 'done' and h.rec_date >= pl.planted
    group by pl.plot_id, pl.crop, pl.org_id, pl.area_m2, pl.planted),
  d as (select crop, org_id, (first_h - planted) as days, case when area_m2 > 0 then total / area_m2 end as ym2 from hv where first_h - planted between 20 and 400),
  g as (select p.crop, avg(r.qty) a, count(*)::int c from public.records r join public.plots p on p.id = r.plot_id
        where r.type = 'germination' and r.status = 'done' and r.qty between 0 and 100 and (o is null or p.org_id = o) group by p.crop)
  select d.crop, count(*)::int, percentile_cont(0.25) within group (order by d.days)::numeric, percentile_cont(0.5) within group (order by d.days)::numeric,
    percentile_cont(0.75) within group (order by d.days)::numeric, max(g.a)::numeric, coalesce(max(g.c), 0), avg(d.ym2)::numeric, count(distinct d.org_id)::int
  from d left join g on g.crop = d.crop group by d.crop having count(*) >= 3
$$;

create or replace function public.learn_refresh(k text) returns void language plpgsql security definer set search_path = public as $$
declare j jsonb;
begin
  -- only one person's request does the work; everyone else uses the saved numbers meanwhile
  if not pg_try_advisory_xact_lock(hashtext('plottag-learn-' || k)) then return; end if;
  if exists (select 1 from public.learn_cache where kind = k and at > now() - interval '6 hours') then return; end if;
  if k = 'crop' then
    select coalesce(jsonb_agg(to_jsonb(x)), '[]') into j from public.learn_crops(null) x where x.spaces >= 3;
  elsif k = 'product' then
    -- each space counts once (its own middle value), and at least 3 different spaces must agree, so one farm cannot steer the advice
    select coalesce(jsonb_agg(to_jsonb(x)), '[]') into j from (
      select item, count(*)::int n, percentile_cont(0.75) within group (order by m)::numeric p75 from (
        select lower(trim(item)) item, org_id, percentile_cont(0.5) within group (order by safe_days) m from public.records
        where type = 'input' and status = 'done' and safe_days > 0 and length(trim(item)) between 2 and 60 group by 1, 2) s
      group by item having count(*) >= 3) x;
  else
    select coalesce(jsonb_agg(to_jsonb(x)), '[]') into j from (
      select p.crop, lower(trim(r.item)) item, count(distinct r.plot_id)::int n from public.records r join public.plots p on p.id = r.plot_id
      where r.type = 'pest' and r.status = 'done' and r.rec_date between current_date - 14 and current_date and length(trim(r.item)) between 2 and 60
      group by 1, 2 having count(distinct p.org_id) >= 3) x;
  end if;
  insert into public.learn_cache (kind, data, at) values (k, j, now()) on conflict (kind) do update set data = excluded.data, at = now();
end $$;

drop function if exists public.crop_learning();
create function public.crop_learning() returns table (crop text, n int, p25 numeric, med numeric, p75 numeric, avg_germ numeric, n_germ int, avg_yield_m2 numeric)
language plpgsql volatile security definer set search_path = public as $$
begin
  if auth.uid() is null then return; end if;
  if not exists (select 1 from public.learn_cache where kind = 'crop' and at > now() - interval '6 hours') then perform public.learn_refresh('crop'); end if;
  return query with s as (select x.* from public.learn_cache c, jsonb_to_recordset(c.data) as x(crop text, n int, p25 numeric, med numeric, p75 numeric, avg_germ numeric, n_germ int, avg_yield_m2 numeric) where c.kind = 'crop')
    select * from s union all
    select o.crop, o.n, o.p25, o.med, o.p75, o.avg_germ, o.n_germ, o.avg_yield_m2 from public.learn_crops(public.my_org()) o
    where public.my_org() is not null and not exists (select 1 from s where s.crop = o.crop);
end $$;

drop function if exists public.product_learning();
create function public.product_learning() returns table (item text, n int, p75 numeric)
language plpgsql volatile security definer set search_path = public as $$
begin
  if auth.uid() is null then return; end if;
  if not exists (select 1 from public.learn_cache where kind = 'product' and at > now() - interval '6 hours') then perform public.learn_refresh('product'); end if;
  -- where your own space and the shared value differ, the longer (safer) wait is shown
  return query with a as (
      select x.item, x.n, x.p75 from public.learn_cache c, jsonb_to_recordset(c.data) as x(item text, n int, p75 numeric) where c.kind = 'product'
      union all
      select lower(trim(r.item)), count(*)::int, percentile_cont(0.75) within group (order by r.safe_days)::numeric from public.records r
      where r.org_id = public.my_org() and r.type = 'input' and r.status = 'done' and r.safe_days > 0 and length(trim(r.item)) between 2 and 60 group by 1 having count(*) >= 3)
    select a.item, max(a.n), max(a.p75) from a group by a.item;
end $$;

drop function if exists public.pest_watch(int);
create function public.pest_watch(days int default 14) returns table (scope text, crop text, item text, n int)
language plpgsql volatile security definer set search_path = public as $$
begin
  if auth.uid() is null then return; end if;
  if not exists (select 1 from public.learn_cache where kind = 'pest' and at > now() - interval '6 hours') then perform public.learn_refresh('pest'); end if;
  return query
    select 'your space'::text, p.crop, lower(trim(r.item)), count(distinct r.plot_id)::int from public.records r join public.plots p on p.id = r.plot_id
    where r.org_id = public.my_org() and r.type = 'pest' and r.status = 'done' and r.rec_date >= current_date - least(days, 60) and length(trim(r.item)) between 2 and 60 group by 2, 3
    union all
    select 'region'::text, x.crop, x.item, x.n from public.learn_cache c, jsonb_to_recordset(c.data) as x(crop text, item text, n int) where c.kind = 'pest';
end $$;

-- ============ PART 2: SECURITY ============
-- 5. A record must belong to a plot in the same space (before: any space could write on another farm's public page)
create or replace function public.t_record_guard() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.plot_id is null then return new; end if;
  if not exists (select 1 from public.plots where id = new.plot_id and org_id = new.org_id) then
    raise exception 'This plot is not in your space' using errcode = '42501'; end if;
  if tg_op = 'UPDATE' and auth.uid() is not null and new.created_by is not null then new.created_by := old.created_by; end if;
  return new;
end $$;
drop trigger if exists trg_record_guard on public.records;
create trigger trg_record_guard before insert or update of plot_id, org_id, created_by on public.records for each row execute function public.t_record_guard();
create or replace function public.t_plot_guard() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' and new.owner_id is not distinct from old.owner_id and new.org_id = old.org_id then return new; end if;
  if new.owner_id is not null and not exists (select 1 from public.profiles where id = new.owner_id and org_id = new.org_id) then
    raise exception 'The farmer must be a member of this space' using errcode = '42501'; end if;
  return new;
end $$;
drop trigger if exists trg_plot_guard on public.plots;
create trigger trg_plot_guard before insert or update of owner_id, org_id on public.plots for each row execute function public.t_plot_guard();

-- 6. Support: only real staff can sign as staff, tickets stay in your own space, staff can change the status but not who asked
drop policy if exists t_insert on public.tickets;
create policy t_insert on public.tickets for insert with check (
  created_by = (select auth.uid()) and (select public.is_active()) and org_id is not distinct from (select public.my_org())
  and status = 'open' and assigned_to is null and length(subject) between 1 and 300
  and not public.is_blocked(case when route = 'platform' then 'support' else 'extension' end) and public.open_ticket_count() < 5);
drop policy if exists tm_insert on public.ticket_messages;
create policy tm_insert on public.ticket_messages for insert with check (
  sender_id = (select auth.uid()) and (select public.is_active()) and length(body) between 1 and 6000 and public.can_see_ticket(ticket_id)
  and (sender_role in ('user', 'bot') or public.is_ticket_staff(ticket_id)));
revoke update on public.tickets from authenticated, anon;
grant update (status, assigned_to, route, updated_at) on public.tickets to authenticated;
revoke update on public.ticket_messages from authenticated, anon;
revoke update on public.notifications from authenticated, anon;
grant update (read_at) on public.notifications to authenticated;

-- 7. Market: signed-in farm admins only, finished requests stay finished, no flooding, a listing keeps its real farm name
create or replace function public.respond_order(oid uuid, new_status text, reply_text text default null) returns void
language plpgsql security definer set search_path = public as $$
declare o public.market_orders;
begin
  if public.my_role() is distinct from 'admin' or public.my_org() is null then raise exception 'Only a farm admin can answer requests'; end if;
  if new_status not in ('accepted','declined','fulfilled') then raise exception 'Bad status'; end if;
  select * into o from public.market_orders where id = oid for update;
  if o.id is null or not (o.org_id is not distinct from public.my_org() or o.org_id is null) then raise exception 'Request not found'; end if;
  if o.status not in ('open','accepted') then raise exception 'This request is already closed'; end if;
  if o.org_id is null and new_status <> 'accepted' then raise exception 'Accept this open request first'; end if;
  update public.market_orders set status = new_status, reply = coalesce(nullif(left(trim(reply_text), 1000), ''), reply),
    org_id = coalesce(org_id, public.my_org()), updated_at = now() where id = oid;
end $$;
create or replace function public.open_order_count() returns int language sql stable security definer set search_path = public
as $$ select count(*)::int from public.market_orders where buyer_id = auth.uid() and (status = 'open' or created_at > now() - interval '1 day') $$;
drop policy if exists o_insert on public.market_orders;
create policy o_insert on public.market_orders for insert with check (buyer_id = (select auth.uid()) and status = 'open' and reply is null
  and (select public.my_role()) = 'market' and (select public.is_verified()) and public.open_order_count() < 20);
drop trigger if exists trg_listing_fill on public.listings;
create trigger trg_listing_fill before insert or update on public.listings for each row execute function public.t_listing_fill();

-- 8. Community: only staff can pin or hide
drop policy if exists p_insert on public.posts;
create policy p_insert on public.posts for insert with check (
  author_id = (select auth.uid()) and org_id = (select public.my_org()) and ((not pinned and not hidden) or (select public.is_staff()))
  and coalesce(array_length(images, 1), 0) <= 3 and not public.is_blocked('community') and public.post_rate_ok());
revoke update on public.posts from authenticated, anon;
grant update (pinned, hidden) on public.posts to authenticated;

-- 9. Photos: people can list only their own files (pictures in the app still show), and only pictures, videos and PDFs can be uploaded
drop policy if exists photo_select on storage.objects;
create policy photo_select on storage.objects for select to authenticated using (bucket_id in ('plot-photos', 'media')
  and ((storage.foldername(name))[1] = (select auth.uid())::text or (select public.is_platform_admin())));
update storage.buckets set file_size_limit = 10485760, allowed_mime_types = array['image/jpeg','image/png','image/webp','image/gif','image/heic'] where id = 'plot-photos';
update storage.buckets set file_size_limit = 52428800, allowed_mime_types = array['image/jpeg','image/png','image/webp','image/gif','image/heic','video/mp4','video/webm','video/quicktime','video/3gpp','application/pdf'] where id = 'media';

-- 10. Private details: a linked farm no longer reads the extension space's row (it holds the invite code), and the other way round
drop policy if exists org_ext_read on public.organizations;
drop policy if exists n_read on public.notices;
create policy n_read on public.notices for select using ((select auth.uid()) is not null and (org_id is null or org_id = (select public.my_org())));

-- 11. One vote per person, and logs that cannot be flooded
create table if not exists public.kb_votes (kb_id uuid not null references public.kb_articles(id) on delete cascade, user_id uuid not null references public.profiles(id) on delete cascade, good boolean not null, primary key (kb_id, user_id));
alter table public.kb_votes enable row level security;
revoke all on public.kb_votes from anon, authenticated;
create or replace function public.kb_vote(kid uuid, good boolean) returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or not public.is_active() or good is null then return; end if;
  insert into public.kb_votes (kb_id, user_id, good) values (kid, auth.uid(), kb_vote.good) on conflict do nothing;
  if not found then return; end if;
  update public.kb_articles set helpful = helpful + (case when kb_vote.good then 1 else 0 end), unhelpful = unhelpful + (case when kb_vote.good then 0 else 1 end) where id = kid;
end $$;
create or replace function public.log_error(m text, c text default '', v text default null) returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return; end if;
  update public.app_errors set count = count + 1, last_seen = now(), ver = left(v, 20) where msg = left(m, 300) and ctx = left(coalesce(c, ''), 200);
  if found or (select count(*) from public.app_errors) >= 1000 then return; end if;
  insert into public.app_errors (msg, ctx, ver, role) values (left(m, 300), left(coalesce(c, ''), 200), left(v, 20), public.my_role()) on conflict (msg, ctx) do nothing;
end $$;
create index if not exists help_events_user on public.help_events (user_id, created_at desc);
create or replace function public.help_rate_ok() returns boolean language sql stable security definer set search_path = public
as $$ select (select count(*) from public.help_events where user_id = auth.uid() and created_at > now() - interval '1 day') < 100 $$;
drop policy if exists he_insert on public.help_events;
create policy he_insert on public.help_events for insert with check (user_id = (select auth.uid()) and length(coalesce(question, '')) <= 300 and public.help_rate_ok());

-- 12. Checks that let "no role at all" slip through, and stronger invite codes
create or replace function public.need_admin() returns void language plpgsql stable security definer set search_path = public
as $$ begin if public.my_role() is distinct from 'admin' or public.my_org() is null then raise exception 'Only the space admin can do this'; end if; end $$;
create or replace function public.new_code() returns text language sql volatile set search_path = public as $$ select substr(replace(gen_random_uuid()::text, '-', ''), 1, 10) $$;
alter table public.organizations alter column join_code set default public.new_code();
create or replace function public.remove_member(uid uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.need_admin();
  if uid = auth.uid() or not exists (select 1 from public.profiles where id = uid and org_id = public.my_org()) then raise exception 'That person is not a member of your space'; end if;
  update public.plots set owner_id = null where owner_id = uid and org_id = public.my_org();
  update public.profiles set org_id = null, role = 'farmer' where id = uid;
end $$;
create or replace function public.new_join_code() returns text language plpgsql security definer set search_path = public as $$
declare c text := public.new_code();
begin perform public.need_admin(); update public.organizations set join_code = c where id = public.my_org(); return c; end $$;
create or replace function public.platform_new_code(oid uuid) returns text language plpgsql security definer set search_path = public as $$
declare c text := public.new_code();
begin perform public.platform_guard(); update public.organizations set join_code = c where id = oid;
  perform public.audit('new invite code for', (select name from public.organizations where id = oid)); return c; end $$;
create or replace function public.submit_payment(inv uuid, txn text) returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.need_admin();
  update public.invoices set status = 'submitted', payer_ref = left(trim(txn), 100) where id = inv and org_id = public.my_org() and status in ('pending','submitted');
end $$;

-- 13. Visitors without an account may call one function only: the public plot page. Everything else needs a sign-in.
--     Helpers that only the database itself uses cannot be called from outside at all.
revoke execute on all functions in schema public from public, anon;
grant execute on all functions in schema public to authenticated, service_role;
grant execute on function public.public_plot(uuid) to anon;
revoke execute on function public.purge_old_data(), public.learn_refresh(text), public.learn_crops(uuid), public.new_code() from authenticated;
alter default privileges in schema public revoke execute on functions from public, anon;
revoke all on all tables in schema public from anon;
revoke truncate, references, trigger on all tables in schema public from authenticated;
analyze;
select 'PlotTag v11 is installed' as result;
