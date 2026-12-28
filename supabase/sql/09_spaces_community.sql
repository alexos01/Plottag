-- PlotTag v10. Run after 08. Keeps your data.
-- Adds: photo upload fix, terms consent, extension spaces, a FAQ per space, features per space,
-- community posts and comments, learning library, and support tools (block people, internal notes).

-- 0. PHOTO UPLOAD FIX: uploads need a SELECT policy as well, and a second bucket for community and library media
insert into storage.buckets (id, name, public) values ('plot-photos', 'plot-photos', true), ('media', 'media', true)
  on conflict (id) do update set public = true;
drop policy if exists photo_select on storage.objects;
create policy photo_select on storage.objects for select to authenticated using (bucket_id in ('plot-photos', 'media'));
drop policy if exists media_insert on storage.objects;
drop policy if exists media_update on storage.objects;
drop policy if exists media_delete on storage.objects;
create policy media_insert on storage.objects for insert to authenticated with check (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);
create policy media_update on storage.objects for update to authenticated using (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);
create policy media_delete on storage.objects for delete to authenticated using (bucket_id = 'media' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_platform_admin()));

create or replace function public.set_plot_photo(pid uuid, url text) returns void language plpgsql security definer set search_path = public as $$
begin
  update public.plots set photo_url = url where id = pid and org_id = public.my_org() and (owner_id = auth.uid() or public.is_staff());
  if not found then raise exception 'You cannot change the photo of this plot'; end if;
end $$;

-- 1. Terms consent
alter table public.profiles add column if not exists terms_version text, add column if not exists terms_accepted_at timestamptz;
create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name, email, terms_version, terms_accepted_at)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', new.email), new.email,
          new.raw_user_meta_data->>'terms_version', nullif(new.raw_user_meta_data->>'terms_accepted_at', '')::timestamptz)
  on conflict do nothing;
  return new;
end $$;
create or replace function public.accept_terms(v text) returns void language plpgsql security definer set search_path = public as $$
begin update public.profiles set terms_version = v, terms_accepted_at = now() where id = auth.uid(); end $$;

-- 2. Tighten who can change what directly (everything else goes through checked functions)
revoke update on public.organizations from authenticated;
grant update (name) on public.organizations to authenticated;
revoke update on public.profiles from authenticated;
grant update (role) on public.profiles to authenticated;
drop policy if exists prof_admin_update on public.profiles;
create policy prof_admin_update on public.profiles for update
  using (org_id = public.my_org() and public.my_role() = 'admin' and role <> 'market')
  with check (org_id = public.my_org() and role in ('farmer', 'officer', 'admin'));

-- 3. Space types, extension links and features
alter table public.organizations
  add column if not exists kind text not null default 'farm' check (kind in ('farm', 'extension')),
  add column if not exists ext_org_id uuid references public.organizations(id) on delete set null,
  add column if not exists features jsonb not null default '{}'::jsonb,
  add column if not exists about text;

create or replace function public.my_ext_org() returns uuid language sql stable security definer set search_path = public
as $$ select ext_org_id from public.organizations where id = public.my_org() $$;
create or replace function public.is_ext_for(oid uuid) returns boolean language sql stable security definer set search_path = public
as $$ select public.my_org() is not null and public.is_staff() and exists (select 1 from public.organizations o where o.id = oid and o.ext_org_id = public.my_org()) $$;
create or replace function public.org_is_ext() returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.organizations where id = public.my_org() and kind = 'extension') $$;

drop policy if exists org_ext_read on public.organizations;
create policy org_ext_read on public.organizations for select using (id = public.my_ext_org() or public.is_ext_for(id));

create or replace function public.ext_spaces() returns table (id uuid, name text, about text) language sql stable security definer set search_path = public
as $$ select id, name, about from public.organizations where kind = 'extension' order by name $$;
create or replace function public.set_extension_space(eid uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  if public.my_role() <> 'admin' then raise exception 'Only the space admin can do this'; end if;
  if eid is not null and not exists (select 1 from public.organizations where id = eid and kind = 'extension') then raise exception 'That is not an extension space'; end if;
  update public.organizations set ext_org_id = eid where id = public.my_org() and kind = 'farm';
end $$;
create or replace function public.update_org_about(txt text) returns void language plpgsql security definer set search_path = public as $$
begin
  if public.my_role() <> 'admin' then raise exception 'Only the space admin can do this'; end if;
  update public.organizations set about = left(txt, 500) where id = public.my_org();
end $$;
create or replace function public.set_features(f jsonb) returns void language plpgsql security definer set search_path = public as $$
begin
  if public.my_role() <> 'admin' then raise exception 'Only the space admin can do this'; end if;
  if jsonb_typeof(f) <> 'object' then raise exception 'Bad features'; end if;
  update public.organizations set features = f where id = public.my_org();
end $$;
create or replace function public.ext_linked_spaces() returns table (id uuid, name text, members bigint, plots bigint) language sql stable security definer set search_path = public
as $$ select o.id, o.name, (select count(*) from public.profiles p where p.org_id = o.id), (select count(*) from public.plots pl where pl.org_id = o.id)
      from public.organizations o where o.ext_org_id = public.my_org() and public.is_staff() order by o.name $$;
create or replace function public.platform_create_ext_org(org_name text, admin_email text) returns void language plpgsql security definer set search_path = public as $$
declare u uuid; o uuid;
begin
  perform public.platform_guard();
  select id into u from auth.users where lower(email) = lower(trim(admin_email));
  if u is null then raise exception 'No account with that email. Ask them to sign up first.'; end if;
  if exists (select 1 from public.profiles where id = u and (org_id is not null or role = 'market')) then raise exception 'That person already belongs to a space or is a buyer'; end if;
  insert into public.organizations (name, kind) values (trim(org_name), 'extension') returning id into o;
  update public.profiles set org_id = o, role = 'admin' where id = u;
  perform public.audit('created extension space', trim(org_name), trim(admin_email));
end $$;
create or replace function public.platform_link_ext(oid uuid, eid uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.platform_guard();
  update public.organizations set ext_org_id = eid where id = oid and kind = 'farm';
  perform public.audit('linked extension space for', (select name from public.organizations where id = oid));
end $$;
create or replace function public.platform_set_features(oid uuid, f jsonb) returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.platform_guard();
  update public.organizations set features = f where id = oid;
  perform public.audit('changed features of', (select name from public.organizations where id = oid));
end $$;
drop function if exists public.platform_orgs();
create function public.platform_orgs() returns table (id uuid, name text, created_at timestamptz, members bigint, plots bigint, records bigint, plan text, billing_status text, trial_ends date, join_code text, kind text, ext_org_id uuid, features jsonb)
language plpgsql security definer set search_path = public as $$
begin
  perform public.platform_guard();
  return query select o.id, o.name, o.created_at,
    (select count(*) from public.profiles p where p.org_id = o.id), (select count(*) from public.plots pl where pl.org_id = o.id),
    (select count(*) from public.records r where r.org_id = o.id), o.plan, o.billing_status, o.trial_ends, o.join_code, o.kind, o.ext_org_id, o.features
  from public.organizations o order by o.created_at desc;
end $$;

-- 4. Blocking people from writing (support, extension questions, community)
create table if not exists public.blocks (
  user_id uuid not null references public.profiles(id) on delete cascade,
  scope text not null check (scope in ('support', 'extension', 'community')),
  reason text, created_by uuid, created_at timestamptz not null default now(),
  primary key (user_id, scope));
alter table public.blocks enable row level security;
create or replace function public.is_blocked(sc text) returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.blocks where user_id = auth.uid() and scope = sc) $$;
create or replace function public.open_ticket_count() returns int language sql stable security definer set search_path = public
as $$ select count(*)::int from public.tickets where created_by = auth.uid() and status <> 'resolved' $$;
create or replace function public.can_manage_block(uid uuid, sc text) returns boolean language plpgsql stable security definer set search_path = public as $$
declare t public.profiles;
begin
  if public.is_platform_admin() then return true; end if;
  if sc = 'support' then return public.is_support_agent(); end if;
  select * into t from public.profiles where id = uid;
  return t.org_id is not null and public.is_staff() and (t.org_id = public.my_org() or public.is_ext_for(t.org_id));
end $$;
create or replace function public.set_block(uid uuid, sc text, on_ boolean, why text default null) returns void language plpgsql security definer set search_path = public as $$
begin
  if uid = auth.uid() then raise exception 'You cannot block yourself'; end if;
  if exists (select 1 from public.platform_admins where user_id = uid) then raise exception 'Cannot block a super admin'; end if;
  if not public.can_manage_block(uid, sc) then raise exception 'Not allowed'; end if;
  if on_ then
    insert into public.blocks (user_id, scope, reason, created_by) values (uid, sc, why, auth.uid())
    on conflict (user_id, scope) do update set reason = excluded.reason, created_by = auth.uid(), created_at = now();
  else delete from public.blocks where user_id = uid and scope = sc; end if;
  perform public.audit(case when on_ then 'blocked ' else 'unblocked ' end || sc || ' for', (select email from public.profiles where id = uid));
end $$;
create or replace function public.blocked_list(sc text) returns table (user_id uuid, name text, email text, reason text, created_at timestamptz)
language sql stable security definer set search_path = public as $$
  select b.user_id, p.full_name, p.email, b.reason, b.created_at from public.blocks b join public.profiles p on p.id = b.user_id
  where b.scope = sc and (public.is_platform_admin() or (sc = 'support' and public.is_support_agent())
        or (sc <> 'support' and public.is_staff() and (p.org_id = public.my_org() or public.is_ext_for(p.org_id)))) $$;

-- 5. Support tickets can now go to an extension space; staff can leave internal notes
alter table public.tickets add column if not exists ext_org_id uuid references public.organizations(id) on delete set null;
alter table public.tickets drop constraint if exists tickets_route_check;
alter table public.tickets add constraint tickets_route_check check (route in ('org', 'platform', 'ext'));
alter table public.ticket_messages drop constraint if exists ticket_messages_sender_role_check;
alter table public.ticket_messages add constraint ticket_messages_sender_role_check check (sender_role in ('user', 'bot', 'staff', 'support', 'note'));

create or replace function public.t_ticket_fill() returns trigger language plpgsql security definer set search_path = public as $$
begin
  select coalesce(full_name, email), email, phone into new.by_name, new.by_email, new.by_phone from public.profiles where id = new.created_by;
  if new.route = 'ext' then
    select ext_org_id into new.ext_org_id from public.organizations where id = new.org_id;
    if new.ext_org_id is null then new.route := 'org'; end if;
  end if;
  return new;
end $$;
create or replace function public.t_ticket_new() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.route = 'platform' then
    insert into public.notifications (user_id, kind, title, body, url)
    select u, 'support', 'New support request', new.subject, '?v=inbox'
    from (select user_id as u from public.platform_admins union select user_id from public.support_agents) x where u <> new.created_by;
  elsif new.route = 'ext' then
    insert into public.notifications (user_id, kind, title, body, url)
    select id, 'support', 'New question from a farmer', new.subject, '?v=inbox' from public.profiles
    where org_id = new.ext_org_id and role in ('officer', 'admin') and id <> new.created_by;
  else
    insert into public.notifications (user_id, kind, title, body, url)
    select id, 'support', 'New request from a farmer', new.subject, '?v=inbox' from public.profiles
    where org_id = new.org_id and role in ('officer', 'admin') and id <> new.created_by;
  end if;
  return new;
end $$;
create or replace function public.can_see_ticket(tid uuid) returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.tickets t where t.id = tid and (
     t.created_by = auth.uid() or public.is_platform_admin()
     or (t.route = 'platform' and public.is_support_agent())
     or (t.route = 'org' and t.org_id = public.my_org() and public.is_staff())
     or (t.route = 'ext' and t.ext_org_id = public.my_org() and public.is_staff()))) $$;
create or replace function public.is_ticket_staff(tid uuid) returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.tickets t where t.id = tid and (
     public.is_platform_admin()
     or (t.route = 'platform' and public.is_support_agent())
     or (t.route = 'org' and t.org_id = public.my_org() and public.is_staff())
     or (t.route = 'ext' and t.ext_org_id = public.my_org() and public.is_staff()))) $$;

drop policy if exists t_read on public.tickets;
drop policy if exists t_insert on public.tickets;
drop policy if exists t_update on public.tickets;
create policy t_read on public.tickets for select using (
  created_by = auth.uid() or public.is_platform_admin() or (route = 'platform' and public.is_support_agent())
  or (route = 'org' and org_id = public.my_org() and public.is_staff()) or (route = 'ext' and ext_org_id = public.my_org() and public.is_staff()));
create policy t_insert on public.tickets for insert with check (
  created_by = auth.uid() and not public.is_blocked(case when route = 'platform' then 'support' else 'extension' end) and public.open_ticket_count() < 5);
create policy t_update on public.tickets for update
  using (public.is_platform_admin() or (route = 'platform' and public.is_support_agent())
         or (route = 'org' and org_id = public.my_org() and public.is_staff()) or (route = 'ext' and ext_org_id = public.my_org() and public.is_staff()))
  with check (public.is_platform_admin() or public.is_support_agent() or (org_id = public.my_org() and public.is_staff()) or (ext_org_id = public.my_org() and public.is_staff()));
drop policy if exists tm_read on public.ticket_messages;
drop policy if exists tm_insert on public.ticket_messages;
create policy tm_read on public.ticket_messages for select using (public.can_see_ticket(ticket_id) and (sender_role <> 'note' or public.is_ticket_staff(ticket_id)));
create policy tm_insert on public.ticket_messages for insert with check (
  sender_id = auth.uid() and public.can_see_ticket(ticket_id) and (sender_role <> 'note' or public.is_ticket_staff(ticket_id)));
create or replace function public.support_team() returns table (id uuid, name text) language sql stable security definer set search_path = public as $$
  select p.id, coalesce(p.full_name, p.email) from public.profiles p
  where (public.is_platform_admin() or public.is_support_agent())
    and (p.id in (select user_id from public.support_agents) or p.id in (select user_id from public.platform_admins)) $$;

-- 6. A FAQ for each space (and extension spaces write one for all the spaces they serve)
alter table public.kb_articles add column if not exists org_id uuid references public.organizations(id) on delete cascade;
drop policy if exists kb_read on public.kb_articles;
drop policy if exists kb_write on public.kb_articles;
create policy kb_read on public.kb_articles for select using (
  auth.uid() is not null and (
    (status = 'approved' and (org_id is null or org_id = public.my_org() or org_id = public.my_ext_org() or public.is_ext_for(org_id)))
    or public.is_platform_admin() or public.is_support_agent()));
create policy kb_write on public.kb_articles for all
  using (public.is_platform_admin() or public.is_support_agent() or (org_id is not null and ((org_id = public.my_org() and public.is_staff()) or public.is_ext_for(org_id))))
  with check (public.is_platform_admin() or public.is_support_agent() or (org_id is not null and ((org_id = public.my_org() and public.is_staff()) or public.is_ext_for(org_id))));

-- 7. Learning library (videos, articles, pictures, files). Publishers: extension spaces and farm spaces. Everyone in a linked space can watch.
create table if not exists public.library_items (
  id uuid primary key default gen_random_uuid(),
  org_id uuid default public.my_org() references public.organizations(id) on delete cascade,
  title text not null, kind text not null default 'video' check (kind in ('video', 'article', 'image', 'file')),
  url text, body text, crop text, is_public boolean not null default false,
  created_by uuid default auth.uid() references public.profiles(id) on delete set null,
  created_at timestamptz not null default now());
alter table public.library_items enable row level security;
drop policy if exists lib_read on public.library_items;
drop policy if exists lib_insert on public.library_items;
drop policy if exists lib_update on public.library_items;
drop policy if exists lib_delete on public.library_items;
create policy lib_read on public.library_items for select using (
  auth.uid() is not null and (is_public or org_id = public.my_org() or org_id = public.my_ext_org() or public.is_platform_admin()));
create policy lib_insert on public.library_items for insert with check (
  (org_id = public.my_org() and public.is_staff() and (not is_public or public.org_is_ext())) or (public.is_platform_admin() and is_public));
create policy lib_update on public.library_items for update using (
  (org_id = public.my_org() and public.is_staff()) or public.is_platform_admin()) with check (
  (org_id = public.my_org() and public.is_staff() and (not is_public or public.org_is_ext())) or (public.is_platform_admin() and is_public));
create policy lib_delete on public.library_items for delete using ((org_id = public.my_org() and public.is_staff()) or public.is_platform_admin());

-- 8. Community: problems and tips, comments and likes. Seen by the space and by its extension space.
create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null default public.my_org() references public.organizations(id) on delete cascade,
  author_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  author_name text, author_role text,
  body text not null check (length(body) between 1 and 2000),
  images text[] not null default '{}', crop text,
  pinned boolean not null default false, hidden boolean not null default false,
  created_at timestamptz not null default now());
create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  author_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  author_name text, author_role text,
  body text not null check (length(body) between 1 and 1000),
  created_at timestamptz not null default now());
create table if not exists public.post_likes (
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  primary key (post_id, user_id));
alter table public.posts enable row level security;
alter table public.comments enable row level security;
alter table public.post_likes enable row level security;

create or replace function public.can_see_post(pid uuid) returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.posts p where p.id = pid
      and (p.org_id = public.my_org() or public.is_ext_for(p.org_id) or public.is_platform_admin())
      and (not p.hidden or p.author_id = auth.uid() or public.is_platform_admin() or (p.org_id = public.my_org() and public.is_staff()) or public.is_ext_for(p.org_id))) $$;
create or replace function public.is_post_staff(pid uuid) returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.posts p where p.id = pid and (public.is_platform_admin() or (p.org_id = public.my_org() and public.is_staff()) or public.is_ext_for(p.org_id))) $$;
create or replace function public.post_rate_ok() returns boolean language sql stable security definer set search_path = public
as $$ select (select count(*) from public.posts where author_id = auth.uid() and created_at > now() - interval '1 hour') < 10 $$;
create or replace function public.comment_rate_ok() returns boolean language sql stable security definer set search_path = public
as $$ select (select count(*) from public.comments where author_id = auth.uid() and created_at > now() - interval '1 hour') < 30 $$;

create or replace function public.t_author_fill() returns trigger language plpgsql security definer set search_path = public as $$
declare r text; k text;
begin
  select coalesce(p.full_name, p.email), p.role, o.kind into new.author_name, r, k from public.profiles p left join public.organizations o on o.id = p.org_id where p.id = new.author_id;
  new.author_role := case when k = 'extension' then 'extension' else r end;
  return new;
end $$;
drop trigger if exists trg_post_fill on public.posts;
create trigger trg_post_fill before insert on public.posts for each row execute function public.t_author_fill();
drop trigger if exists trg_comment_fill on public.comments;
create trigger trg_comment_fill before insert on public.comments for each row execute function public.t_author_fill();

create or replace function public.t_post_new() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.notifications (user_id, kind, title, body, url)
  select id, 'community', 'New post in your community', left(new.body, 100), '?v=community' from public.profiles
  where role in ('officer', 'admin') and id <> new.author_id
    and (org_id = new.org_id or org_id = (select ext_org_id from public.organizations where id = new.org_id));
  return new;
end $$;
drop trigger if exists trg_post_new on public.posts;
create trigger trg_post_new after insert on public.posts for each row execute function public.t_post_new();
create or replace function public.t_comment_new() returns trigger language plpgsql security definer set search_path = public as $$
declare a uuid;
begin
  select author_id into a from public.posts where id = new.post_id;
  if a is not null and a <> new.author_id then
    insert into public.notifications (user_id, kind, title, body, url)
    values (a, 'community', coalesce(new.author_name, 'Someone') || ' replied to your post', left(new.body, 100), '?v=community');
  end if;
  return new;
end $$;
drop trigger if exists trg_comment_new on public.comments;
create trigger trg_comment_new after insert on public.comments for each row execute function public.t_comment_new();

drop policy if exists p_read on public.posts;
drop policy if exists p_insert on public.posts;
drop policy if exists p_update on public.posts;
drop policy if exists p_delete on public.posts;
create policy p_read on public.posts for select using (public.can_see_post(id));
create policy p_insert on public.posts for insert with check (
  author_id = auth.uid() and org_id = public.my_org() and not public.is_blocked('community') and public.post_rate_ok());
create policy p_update on public.posts for update using (public.is_post_staff(id)) with check (public.is_post_staff(id));
create policy p_delete on public.posts for delete using (author_id = auth.uid() or public.is_post_staff(id));
drop policy if exists c_read on public.comments;
drop policy if exists c_insert on public.comments;
drop policy if exists c_delete on public.comments;
create policy c_read on public.comments for select using (public.can_see_post(post_id));
create policy c_insert on public.comments for insert with check (
  author_id = auth.uid() and public.can_see_post(post_id) and not public.is_blocked('community') and public.comment_rate_ok());
create policy c_delete on public.comments for delete using (author_id = auth.uid() or public.is_post_staff(post_id));
drop policy if exists l_like_read on public.post_likes;
drop policy if exists l_like_write on public.post_likes;
drop policy if exists l_like_del on public.post_likes;
create policy l_like_read on public.post_likes for select using (public.can_see_post(post_id));
create policy l_like_write on public.post_likes for insert with check (user_id = auth.uid() and public.can_see_post(post_id));
create policy l_like_del on public.post_likes for delete using (user_id = auth.uid());

-- 9. Permissions
grant select, insert, update, delete on public.library_items, public.posts, public.comments, public.post_likes to authenticated;
grant usage, select on all sequences in schema public to authenticated;
grant execute on all functions in schema public to authenticated;

-- 10. Keep the privacy notice true: delete old logs. Schedule it daily (Integrations > Cron > SQL snippet: select public.purge_old_data();)
create or replace function public.purge_old_data() returns void language plpgsql security definer set search_path = public as $$
begin
  delete from public.help_events where created_at < now() - interval '12 months';
  delete from public.app_errors where last_seen < now() - interval '12 months';
  delete from public.audit_log where created_at < now() - interval '24 months';
  delete from public.notifications where created_at < now() - interval '6 months';
  delete from public.ai_usage where day < current_date - 30;
end $$;
revoke execute on function public.purge_old_data() from public, anon, authenticated;
