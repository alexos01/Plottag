-- PlotTag v9: the learning loop. Run after 07. Keeps your data.
-- The app learns in four ways, all from real use:
--   1. Questions it could not answer are recorded, and your team's answers become reusable FAQ entries (kb_articles).
--   2. Real harvest, germination and yield records give local averages that replace the general crop tables.
--   3. Safe-harvest days that farmers record for each product become suggestions for the next farmer (the cautious 75th percentile).
--   4. Pests reported by farms become an early warning, and app errors are collected so they can be fixed.
-- Only aggregates with at least 3 records are ever shared between spaces.

-- 1. Knowledge base grown by the support team
create table if not exists public.kb_articles (
  id uuid primary key default gen_random_uuid(),
  question text not null, answer text not null, crop text,
  source text not null default 'team' check (source in ('team','ticket')),
  status text not null default 'approved' check (status in ('approved','draft')),
  helpful int not null default 0, unhelpful int not null default 0,
  created_by uuid default auth.uid() references public.profiles(id) on delete set null,
  created_at timestamptz not null default now());
alter table public.kb_articles enable row level security;
drop policy if exists kb_read on public.kb_articles;
drop policy if exists kb_write on public.kb_articles;
create policy kb_read on public.kb_articles for select using (
  auth.uid() is not null and (status = 'approved' or public.is_platform_admin() or public.is_support_agent()));
create policy kb_write on public.kb_articles for all
  using (public.is_platform_admin() or public.is_support_agent())
  with check (public.is_platform_admin() or public.is_support_agent());
create or replace function public.kb_vote(kid uuid, good boolean) returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return; end if;
  update public.kb_articles set helpful = helpful + (case when good then 1 else 0 end), unhelpful = unhelpful + (case when good then 0 else 1 end) where id = kid;
end $$;

-- 2. What people searched for and whether the answer helped
create table if not exists public.help_events (
  id bigserial primary key,
  user_id uuid default auth.uid() references public.profiles(id) on delete set null,
  outcome text not null, question text, kb_id text,
  created_at timestamptz not null default now());
alter table public.help_events enable row level security;
drop policy if exists he_insert on public.help_events;
drop policy if exists he_read on public.help_events;
create policy he_insert on public.help_events for insert with check (user_id = auth.uid());
create policy he_read on public.help_events for select using (public.is_platform_admin() or public.is_support_agent());

-- 3. App errors, grouped so the same error counts up instead of filling the table
create table if not exists public.app_errors (
  id bigserial primary key, msg text not null, ctx text not null default '', ver text, role text,
  count int not null default 1, first_seen timestamptz not null default now(), last_seen timestamptz not null default now(),
  unique (msg, ctx));
alter table public.app_errors enable row level security;
drop policy if exists ae_read on public.app_errors;
create policy ae_read on public.app_errors for select using (public.is_platform_admin());
create or replace function public.log_error(m text, c text default '', v text default null) returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return; end if;
  insert into public.app_errors (msg, ctx, ver, role) values (left(m, 300), left(coalesce(c, ''), 200), v, public.my_role())
  on conflict (msg, ctx) do update set count = public.app_errors.count + 1, last_seen = now(), ver = excluded.ver;
end $$;

-- 4. Local crop numbers from real records (only crops with 3 or more finished plots)
create or replace function public.crop_learning() returns table (crop text, n int, p25 numeric, med numeric, p75 numeric, avg_germ numeric, n_germ int, avg_yield_m2 numeric)
language sql stable security definer set search_path = public as $$
  with pl as (
    select p.id plot_id, p.crop, p.area_m2, min(r.rec_date) planted
    from public.plots p join public.records r on r.plot_id = p.id and r.type = 'planting' and r.status = 'done'
    where p.crop is not null group by p.id, p.crop, p.area_m2),
  hv as (
    select pl.crop, pl.area_m2, pl.planted, min(h.rec_date) first_h, sum(h.qty) total
    from pl join public.records h on h.plot_id = pl.plot_id and h.type = 'harvest' and h.status = 'done' and h.rec_date >= pl.planted
    group by pl.plot_id, pl.crop, pl.area_m2, pl.planted),
  d as (select crop, (first_h - planted) as days, case when area_m2 > 0 then total / area_m2 end as ym2 from hv where first_h - planted between 20 and 400),
  g as (select p.crop, r.qty from public.records r join public.plots p on p.id = r.plot_id where r.type = 'germination' and r.status = 'done' and r.qty between 0 and 100)
  select d.crop, count(*)::int,
    percentile_cont(0.25) within group (order by d.days)::numeric, percentile_cont(0.5) within group (order by d.days)::numeric, percentile_cont(0.75) within group (order by d.days)::numeric,
    (select avg(g.qty) from g where g.crop = d.crop)::numeric, (select count(*)::int from g where g.crop = d.crop), avg(d.ym2)::numeric
  from d group by d.crop having count(*) >= 3
$$;

-- 5. Safe-harvest days people recorded for each product (cautious: the 75th percentile)
create or replace function public.product_learning() returns table (item text, n int, p75 numeric)
language sql stable security definer set search_path = public as $$
  select lower(trim(item)), count(*)::int, percentile_cont(0.75) within group (order by safe_days)::numeric
  from public.records where type = 'input' and status = 'done' and safe_days > 0 and length(trim(item)) between 2 and 60
  group by 1 having count(*) >= 3
$$;

-- 6. Pest watch: pests reported lately in your space, and in the wider region when 3 or more farms report the same one
create or replace function public.pest_watch(days int default 14) returns table (scope text, crop text, item text, n int)
language sql stable security definer set search_path = public as $$
  select 'your space'::text, p.crop, lower(trim(r.item)), count(distinct r.plot_id)::int
  from public.records r join public.plots p on p.id = r.plot_id
  where r.type = 'pest' and r.status = 'done' and r.rec_date >= current_date - days and p.org_id = public.my_org() and length(trim(r.item)) between 2 and 60
  group by 2, 3
  union all
  select 'region'::text, p.crop, lower(trim(r.item)), count(distinct r.plot_id)::int
  from public.records r join public.plots p on p.id = r.plot_id
  where r.type = 'pest' and r.status = 'done' and r.rec_date >= current_date - days and p.org_id is distinct from public.my_org() and length(trim(r.item)) between 2 and 60
  group by 2, 3 having count(distinct r.plot_id) >= 3
$$;

grant select, insert, update, delete on public.kb_articles, public.help_events, public.app_errors to authenticated;
grant usage, select on all sequences in schema public to authenticated;
grant execute on all functions in schema public to authenticated;
