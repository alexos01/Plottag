-- PlotTag v2: multi-organisation. Paste ALL of this in Supabase > SQL Editor > Run.
-- WARNING: this replaces the v1 tables (test data is deleted). User logins in Authentication are kept.

drop table if exists public.extension_contacts, public.records, public.plots, public.profiles, public.organizations cascade;
drop function if exists public.handle_new_user() cascade;
drop function if exists public.my_role() cascade;

create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  join_code text unique not null default substr(md5(random()::text || clock_timestamp()::text), 1, 8),
  created_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  org_id uuid references public.organizations(id) on delete set null,
  full_name text, email text, phone text,
  role text not null default 'farmer' check (role in ('farmer','officer','admin'))
);

create function public.my_org() returns uuid language sql stable security definer set search_path = public
as $$ select org_id from public.profiles where id = auth.uid() $$;
create function public.my_role() returns text language sql stable security definer set search_path = public
as $$ select role from public.profiles where id = auth.uid() $$;
create function public.is_staff() returns boolean language sql stable security definer set search_path = public
as $$ select coalesce((select role in ('officer','admin') from public.profiles where id = auth.uid()), false) $$;

create table public.plots (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null default public.my_org() references public.organizations(id) on delete cascade,
  owner_id uuid default auth.uid() references public.profiles(id) on delete set null,
  code text not null, name text, crop text, area_m2 numeric,
  lat double precision, lng double precision,
  soil_type text, soil_ph numeric, drainage text, irrigation text, sun text,
  prev_crop text, goal text, photo_url text,
  created_at timestamptz not null default now(),
  unique (org_id, code)
);

create table public.records (
  id uuid primary key,
  org_id uuid not null default public.my_org() references public.organizations(id) on delete cascade,
  plot_id uuid not null references public.plots(id) on delete cascade,
  type text not null check (type in ('planting','input','irrigation','pest','soil_test','harvest','note')),
  status text not null default 'done' check (status in ('done','planned')),
  item text not null, qty numeric not null default 0,
  rec_date date not null, safe_days int not null default 0, notes text,
  created_by uuid not null default auth.uid() references public.profiles(id),
  created_at timestamptz not null default now()
);

create table public.extension_contacts (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null default public.my_org() references public.organizations(id) on delete cascade,
  name text not null, specialty text, phone text not null, area text
);

-- profile row for every new login
create function public.handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name, email)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', new.email), new.email) on conflict do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();
-- profiles for logins that already exist
insert into public.profiles (id, full_name, email) select id, email, email from auth.users on conflict do nothing;

-- Anyone who starts an organisation becomes ITS admin. Joining by invite code makes you a farmer.
create function public.create_org(org_name text, my_phone text default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare o uuid;
begin
  if public.my_org() is not null then raise exception 'You already belong to an organisation'; end if;
  insert into public.organizations (name) values (trim(org_name)) returning id into o;
  update public.profiles set org_id = o, role = 'admin', phone = coalesce(my_phone, phone) where id = auth.uid();
  return o;
end $$;

create function public.join_org(code text, my_phone text default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare o uuid;
begin
  if public.my_org() is not null then raise exception 'You already belong to an organisation'; end if;
  select id into o from public.organizations where lower(join_code) = lower(trim(code));
  if o is null then raise exception 'Invalid invite code'; end if;
  update public.profiles set org_id = o, role = 'farmer', phone = coalesce(my_phone, phone) where id = auth.uid();
  return o;
end $$;

create function public.remove_member(uid uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  if public.my_role() <> 'admin' then raise exception 'Admins only'; end if;
  update public.plots set owner_id = null where owner_id = uid and org_id = public.my_org();
  update public.profiles set org_id = null, role = 'farmer' where id = uid and org_id = public.my_org() and id <> auth.uid();
end $$;

create function public.new_join_code() returns text language plpgsql security definer set search_path = public as $$
declare c text := substr(md5(random()::text || clock_timestamp()::text), 1, 8);
begin
  if public.my_role() <> 'admin' then raise exception 'Admins only'; end if;
  update public.organizations set join_code = c where id = public.my_org();
  return c;
end $$;

create function public.org_officers() returns table (full_name text, phone text, role text)
language sql stable security definer set search_path = public as
$$ select full_name, phone, role from public.profiles
   where org_id = public.my_org() and role in ('officer','admin') and phone is not null and phone <> '' $$;

alter table public.organizations enable row level security;
alter table public.profiles enable row level security;
alter table public.plots enable row level security;
alter table public.records enable row level security;
alter table public.extension_contacts enable row level security;

create policy org_read on public.organizations for select using (id = public.my_org());
create policy org_admin_update on public.organizations for update using (id = public.my_org() and public.my_role() = 'admin') with check (id = public.my_org());

create policy prof_read on public.profiles for select using (id = auth.uid() or (org_id = public.my_org() and public.is_staff()));
create policy prof_admin_update on public.profiles for update
  using (org_id = public.my_org() and public.my_role() = 'admin') with check (org_id = public.my_org());

create policy plots_read on public.plots for select using (org_id = public.my_org() and (owner_id = auth.uid() or public.is_staff()));
create policy plots_insert on public.plots for insert with check (org_id = public.my_org() and (public.is_staff() or owner_id = auth.uid()));
create policy plots_update on public.plots for update using (org_id = public.my_org() and (public.is_staff() or owner_id = auth.uid()))
  with check (org_id = public.my_org() and (public.is_staff() or owner_id = auth.uid()));
create policy plots_delete on public.plots for delete using (org_id = public.my_org() and public.my_role() = 'admin');

create policy rec_read on public.records for select using (org_id = public.my_org() and (public.is_staff()
  or exists (select 1 from public.plots p where p.id = plot_id and p.owner_id = auth.uid())));
create policy rec_insert on public.records for insert with check (org_id = public.my_org() and created_by = auth.uid()
  and (public.is_staff() or exists (select 1 from public.plots p where p.id = plot_id and p.owner_id = auth.uid())));
create policy rec_update on public.records for update using (org_id = public.my_org() and (created_by = auth.uid() or public.is_staff()))
  with check (org_id = public.my_org());
create policy rec_delete on public.records for delete using (org_id = public.my_org() and (created_by = auth.uid() or public.my_role() = 'admin'));

create policy ext_read on public.extension_contacts for select using (org_id = public.my_org());
create policy ext_admin on public.extension_contacts for all using (org_id = public.my_org() and public.my_role() = 'admin')
  with check (org_id = public.my_org());

-- Photos of the farm
insert into storage.buckets (id, name, public) values ('plot-photos', 'plot-photos', true) on conflict (id) do nothing;
create policy photo_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'plot-photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy photo_update on storage.objects for update to authenticated
  using (bucket_id = 'plot-photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy photo_delete on storage.objects for delete to authenticated
  using (bucket_id = 'plot-photos' and (storage.foldername(name))[1] = auth.uid()::text);

-- Permissions (row security above still decides who sees what)
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant execute on all functions in schema public to authenticated;
