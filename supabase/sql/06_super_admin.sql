-- Make sokalezwe72@gmail.com the SUPER ADMIN (platform admin) of the whole app.
-- Run in Supabase > SQL Editor > New query. Needs 02_upgrade_v3.sql to have been run first.
-- Super admins can see all users and spaces, change roles, approve market buyers, set help lines,
-- post notices to everyone, manage billing and settings, handle support, and reset any password.
insert into public.platform_admins (user_id)
select id from auth.users where lower(email) = lower('sokalezwe72@gmail.com')
on conflict (user_id) do nothing;

-- Check: should show is_super_admin = true
select u.email, (pa.user_id is not null) as is_super_admin
from auth.users u left join public.platform_admins pa on pa.user_id = u.id
where lower(u.email) = lower('sokalezwe72@gmail.com');

-- To add another super admin later, copy the insert above and change the email.
