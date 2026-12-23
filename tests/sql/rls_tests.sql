\set ON_ERROR_STOP off
\pset pager off
-- users (trigger creates profiles)
insert into auth.users(id,email) values
 ('00000000-0000-0000-0000-0000000000a1','farmadmin@x.com'),('00000000-0000-0000-0000-0000000000f1','farmer1@x.com'),
 ('00000000-0000-0000-0000-0000000000f2','farmer2@x.com'),('00000000-0000-0000-0000-0000000000b1','otheradmin@x.com'),
 ('00000000-0000-0000-0000-0000000000e1','ext@x.com'),('00000000-0000-0000-0000-0000000000c1','agent@x.com'),
 ('00000000-0000-0000-0000-0000000000d1','sokalezwe72@gmail.com');
insert into public.platform_admins(user_id) select id from auth.users where email='sokalezwe72@gmail.com' on conflict do nothing;
create or replace function pg_temp.as_(u text) returns void language plpgsql as $$ begin perform set_config('request.jwt.claim.sub',u,false); perform set_config('request.jwt.claim.role','authenticated',false); end $$;
\echo '--- setup: spaces'
set role authenticated;
select pg_temp.as_('00000000-0000-0000-0000-0000000000a1'); select public.create_org('Farm A') as farm_a \gset
select pg_temp.as_('00000000-0000-0000-0000-0000000000b1'); select public.create_org('Farm B');
reset role; select join_code as ca from public.organizations where name='Farm A' \gset
select join_code as cb from public.organizations where name='Farm B' \gset
set role authenticated;
select pg_temp.as_('00000000-0000-0000-0000-0000000000f1'); select public.join_org(:'ca');
select pg_temp.as_('00000000-0000-0000-0000-0000000000f2'); select public.join_org(:'cb');
\echo '--- super admin creates extension space and links Farm A'
select pg_temp.as_('00000000-0000-0000-0000-0000000000d1');
select public.platform_create_ext_org('Luyengo Extension','ext@x.com');
reset role; select id as ext_id from public.organizations where kind='extension' \gset
select id as fa_id from public.organizations where name='Farm A' \gset
select id as fb_id from public.organizations where name='Farm B' \gset
set role authenticated; select pg_temp.as_('00000000-0000-0000-0000-0000000000d1');
select public.platform_link_ext(:'fa_id',:'ext_id');
select public.platform_add_agent('agent@x.com');
reset role; select ext_org_id=:'ext_id' as farm_a_linked from public.organizations where id=:'fa_id';
select count(*) as agents from public.support_agents;
\echo '--- plot + photo (farmer owns plot)'
set role authenticated; select pg_temp.as_('00000000-0000-0000-0000-0000000000f1');
insert into public.plots(code,name,crop,area_m2,owner_id) values ('P-1','Tom','Tomato',10,'00000000-0000-0000-0000-0000000000f1') returning id as plot_id \gset
select public.set_plot_photo(:'plot_id','https://x/p.jpg'); select photo_url from public.plots where id=:'plot_id';
\echo 'expect ERROR: other farmer cannot set photo'
select pg_temp.as_('00000000-0000-0000-0000-0000000000f2'); select public.set_plot_photo(:'plot_id','https://evil/p.jpg');
\echo '--- storage policies'
reset role; insert into storage.buckets(id,name,public) values ('plot-photos','plot-photos',true),('media','media',true) on conflict do nothing;
select id,public from storage.buckets order by id;
set role authenticated; select pg_temp.as_('00000000-0000-0000-0000-0000000000f1');
insert into storage.objects(bucket_id,name,owner) values ('plot-photos','00000000-0000-0000-0000-0000000000f1/a.jpg','00000000-0000-0000-0000-0000000000f1');
\echo 'expect ERROR: upload to another users folder'
insert into storage.objects(bucket_id,name,owner) values ('plot-photos','00000000-0000-0000-0000-0000000000f2/a.jpg','00000000-0000-0000-0000-0000000000f1');
select count(*) as visible_objects from storage.objects;
\echo '--- terms'
select public.accept_terms('1.0'); select terms_version from public.profiles where id='00000000-0000-0000-0000-0000000000f1';
\echo '--- FAQ visibility: space article + global'
reset role;
insert into public.kb_articles(question,answer,status,org_id) values ('Seed in A?','A shop',  'approved', :'fa_id'),('Seed in B?','B shop','approved', :'fb_id'),('Join?','Ask admin','approved',null);
set role authenticated; select pg_temp.as_('00000000-0000-0000-0000-0000000000f1'); select 'farmer in A sees' as who, question from public.kb_articles order by 2;
select pg_temp.as_('00000000-0000-0000-0000-0000000000f2'); select 'farmer in B sees' as who, question from public.kb_articles order by 2;
select pg_temp.as_('00000000-0000-0000-0000-0000000000e1'); select 'ext officer sees' as who, question from public.kb_articles order by 2;
\echo 'farmer cannot write FAQ (expect 0 rows / error)'
select pg_temp.as_('00000000-0000-0000-0000-0000000000f1'); insert into public.kb_articles(question,answer,status,org_id) values ('Hack','x','approved',:'fa_id');
select pg_temp.as_('00000000-0000-0000-0000-0000000000a1'); insert into public.kb_articles(question,answer,status,org_id) values ('Admin FAQ','x','approved',:'fa_id') returning question;
\echo '--- tickets route ext / platform'
select pg_temp.as_('00000000-0000-0000-0000-0000000000f1');
insert into public.tickets(subject,category,route,org_id) values ('Leaf curl','crop','ext',:'fa_id') returning id as t_ext \gset
insert into public.tickets(subject,category,route) values ('Cannot login','app','platform') returning id as t_pl \gset
select pg_temp.as_('00000000-0000-0000-0000-0000000000e1'); select 'ext sees' as who, subject from public.tickets order by 2;
select pg_temp.as_('00000000-0000-0000-0000-0000000000c1'); select 'agent sees' as who, subject from public.tickets order by 2;
select pg_temp.as_('00000000-0000-0000-0000-0000000000b1'); select 'other farm admin sees' as who, count(*) from public.tickets;
select pg_temp.as_('00000000-0000-0000-0000-0000000000a1'); select 'farm admin sees' as who, subject from public.tickets order by 2;
\echo '--- blocking: agent blocks farmer1 from support'
select pg_temp.as_('00000000-0000-0000-0000-0000000000c1'); select public.set_block('00000000-0000-0000-0000-0000000000f1','support',true,'spam');
select * from public.blocked_list('support');
select pg_temp.as_('00000000-0000-0000-0000-0000000000f1');
\echo 'expect ERROR: blocked from support'
insert into public.tickets(subject,category,route) values ('again','app','platform');
\echo 'but can still ask extension (different scope)'
insert into public.tickets(subject,category,route,org_id) values ('still ok','crop','ext',:'fa_id') returning subject;
\echo 'farmer cannot unblock self (expect ERROR)'
select public.set_block('00000000-0000-0000-0000-0000000000f1','support',false);
select pg_temp.as_('00000000-0000-0000-0000-0000000000c1'); select public.set_block('00000000-0000-0000-0000-0000000000f1','support',false); insert into public.tickets(subject,category,route) values ('x','app','platform') returning 1 as should_fail_not_agent_insert;
\echo '--- community'
select pg_temp.as_('00000000-0000-0000-0000-0000000000f1');
insert into public.posts(body,images) values ('My tomato leaves curl','{https://x/1.jpg}');
reset role; select id as post_id from public.posts limit 1 \gset
set role authenticated; select pg_temp.as_('00000000-0000-0000-0000-0000000000f1');
select author_name,author_role from public.posts;
insert into public.comments(post_id,body) values (:'post_id','me too');
select pg_temp.as_('00000000-0000-0000-0000-0000000000f2'); select 'farmer in B sees posts of A:' as t, count(*) from public.posts;
select pg_temp.as_('00000000-0000-0000-0000-0000000000e1'); select 'ext officer sees A posts:' as t, count(*) from public.posts;
insert into public.comments(post_id,body) values (:'post_id','Looks like leaf curl virus') returning author_role;
select pg_temp.as_('00000000-0000-0000-0000-0000000000a1'); update public.posts set pinned=true where id=:'post_id' returning pinned;
select pg_temp.as_('00000000-0000-0000-0000-0000000000f2'); update public.posts set pinned=false where id=:'post_id' returning 'B farmer changed A post' as bad;
\echo 'block poster in community, then post fails'
select pg_temp.as_('00000000-0000-0000-0000-0000000000a1'); select public.set_block('00000000-0000-0000-0000-0000000000f1','community',true,'abuse');
select pg_temp.as_('00000000-0000-0000-0000-0000000000f1');
\echo 'expect ERROR: blocked'
insert into public.posts(body) values ('spam');
insert into public.comments(post_id,body) values (:'post_id','spam');
\echo '--- library'
select pg_temp.as_('00000000-0000-0000-0000-0000000000e1'); insert into public.library_items(title,kind,url,is_public) values ('Tomato video','video','https://youtu.be/x',false) returning title;
select pg_temp.as_('00000000-0000-0000-0000-0000000000f1'); select 'farmer A sees library' as t,title from public.library_items;
select pg_temp.as_('00000000-0000-0000-0000-0000000000f2'); select 'farmer B sees library' as t,count(*) from public.library_items;
\echo 'farmer cannot publish (expect ERROR)'
select pg_temp.as_('00000000-0000-0000-0000-0000000000f1'); insert into public.library_items(title,kind) values ('x','article');
\echo '--- features / escalation'
select pg_temp.as_('00000000-0000-0000-0000-0000000000f1'); update public.organizations set features='{"market":false}' where id=:'fa_id' returning 'farmer changed features' as bad;
update public.profiles set role='admin' where id='00000000-0000-0000-0000-0000000000f1' returning 'farmer self-promoted' as bad;
select pg_temp.as_('00000000-0000-0000-0000-0000000000a1'); select public.set_features('{"market":false,"pest":false}'::jsonb); select features from public.organizations where id=:'fa_id';
reset role; select public.purge_old_data();
