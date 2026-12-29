-- 1,000 people, 41 spaces, a year of use. Space 1 is a big co-operative. ids are predictable for the tests.
set session_replication_role=replica;
create function u(k text,n bigint) returns uuid language sql immutable as $$ select md5(k||n)::uuid $$;
insert into auth.users(id,email) select u('user',i),'user'||i||'@example.test' from generate_series(1,1000) i;
insert into organizations(id,name,kind) select u('org',i),'Space '||i,case when i=41 then 'extension' else 'farm' end from generate_series(1,41) i;
update organizations set ext_org_id=u('org',41) where kind='farm';
insert into profiles(id,org_id,full_name,email,phone,role,verified,terms_version)
select u('user',i),case when i<=40 then u('org',i) when i<=45 then u('org',41) when i<=245 then u('org',1) when i<=950 then u('org',2+i%39) end,'Person '||i,'user'||i||'@example.test','+2687600'||i,
 case when i<=41 then 'admin' when i<=45 then 'officer' when i>950 then 'market' when i%20=0 then 'officer' else 'farmer' end,i>950,'1.0' from generate_series(1,1000) i;
insert into platform_admins values(u('user',1000));
insert into plots(id,org_id,owner_id,code,name,crop,area_m2,lat,lng,irrigation)
select u('plot',n),p.org_id,p.id,'P'||n,'Plot '||n,(array['Tomato','Maize','Onion','Cabbage','Beans','Spinach'])[1+n%6],100,-26.5+random(),31+random(),'Hose'
from (select p.*,row_number() over(order by p.id,g) n from profiles p,generate_series(1,3) g where p.org_id is not null and p.org_id<>u('org',41)) p;
insert into records(id,org_id,plot_id,type,status,item,qty,rec_date,safe_days,notes,created_by,created_at)
select gen_random_uuid(),p.org_id,p.id,(array['planting','irrigation','input','pest','harvest','note','irrigation','germination'])[1+g%8],case when g=20 then 'planned' else 'done' end,
 case when g%8=2 then 'Product '||g%5 when g%8=3 then 'Aphid' else p.crop end,(random()*50)::int,current_date-(random()*300)::int,case when g%8=2 then 7 else 0 end,'Routine note for the season',p.owner_id,now()-random()*interval '300 days'
from plots p,generate_series(1,22) g;
insert into notifications(user_id,kind,title,body,url,created_at,pushed_at) select u('user',1+i%1000),'reminder','Time to water','Water today','?v=plots',now()-random()*interval '170 days',now() from generate_series(1,80000) i;
insert into notices(org_id,title,body,created_by) select case when i%10=0 then null else u('org',1+i%41) end,'Notice '||i,'Text',u('user',1) from generate_series(1,400) i;
insert into tickets(id,org_id,created_by,subject,category,route,status) select u('tick',i),p.org_id,p.id,'Question '||i,'crop','org',case when i%4=0 then 'open' else 'resolved' end from generate_series(1,2500) i join profiles p on p.id=u('user',46+i%900);
insert into ticket_messages(ticket_id,sender_id,sender_role,body) select t.id,t.created_by,'user','Message '||g from tickets t,generate_series(1,4) g;
insert into posts(id,org_id,author_id,author_name,author_role,body,created_at) select u('post',i),p.org_id,p.id,p.full_name,p.role,'My crop has spots '||i,now()-random()*interval '200 days' from generate_series(1,4000) i join profiles p on p.id=u('user',46+i%900);
insert into comments(post_id,author_id,author_name,body) select p.id,p.author_id,p.author_name,'Reply '||g from posts p,generate_series(1,4) g;
insert into post_likes(post_id,user_id) select p.id,x.id from posts p join lateral(select id from profiles where org_id=p.org_id limit 5)x on true;
insert into listings(org_id,org_name,crop,qty_kg,created_by) select u('org',1+i%40),'Space','Tomato',10,u('user',1+i%40) from generate_series(1,600) i;
insert into market_orders(id,buyer_id,org_id,crop,qty_kg) select u('order',i),u('user',951+i%49),case when i%3>0 then u('org',1+i%40) end,'Tomato',10 from generate_series(1,900) i;
insert into kb_articles(question,answer,org_id) select 'Q'||i,'A'||i,case when i%3>0 then u('org',1+i%41) end from generate_series(1,200) i;
insert into help_events(user_id,outcome,question) select u('user',1+i%1000),'good','q' from generate_series(1,5000) i;
set session_replication_role=origin; analyze;
