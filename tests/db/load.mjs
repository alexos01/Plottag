// 1,000 fake people open the app within 20 seconds, look around and log work. node load.mjs old|new
import pg from "pg";import {start,id} from "./lib.mjs";const jwt=x=>x; // requests run as the real user with row security on, 10 connections, like the hosted API
const neu=process.argv[2]!=="old",dbp=5511,s=await start(dbp,neu?11:10),{db}=s;
const pool=new pg.Pool({host:"127.0.0.1",port:dbp,user:"authenticator",password:"local",database:"postgres",max:10,connectionTimeoutMillis:10000}),st={},lat=[];let cut=0,bytes=0;pool.on("error",()=>{});
const lit=v=>v==null?"null":"'"+String(typeof v==="object"?JSON.stringify(v):v).replace(/'/g,"''")+"'";
function toSql(path,o){let [t,qs]=path.split("?");if(t.startsWith("rpc/")){const f=t.slice(4),a=Object.entries(o.body||{}).map(([k,v])=>k+"=>"+lit(v)).join(",");return `select coalesce(json_agg(x),'[]')::text j from public.${f}(${a}) x`}
 if(o.body){const r=o.body[0],k=Object.keys(r);return `insert into public.${t}(${k}) values(${k.map(c=>lit(r[c]))}) on conflict(id) do update set ${k.map(c=>c+"=excluded."+c)}`}
 const w=[],p=new URLSearchParams(qs);let ord="",lim=1000,off=0;for(const [k,v] of p){if(k==="select")continue;if(k==="order")ord=" order by "+v.split(",").map(x=>x.replace(".desc"," desc")).join(",");else if(k==="limit")lim=Math.min(+v,1000);else if(k==="offset")off=+v;else if(v.startsWith("eq."))w.push(k+"="+lit(v.slice(3)));else if(v.startsWith("in."))w.push(k+" in ("+v.slice(4,-1).split(",").map(lit)+")")}
 return `select coalesce(json_agg(x),'[]')::text j from (select * from public.${t}${w.length?" where "+w.join(" and "):""}${ord} limit ${lim} offset ${off}) x`}
async function call(u,name,path,o={}){const t0=performance.now();let c,err="",data=null;try{c=await pool.connect();const r=await c.query(`begin;set local role authenticated;set local statement_timeout='8s';select set_config('request.jwt.claims','{"sub":"${u}"}',true);${toSql(path,o)};commit`);const x=r.at(-2);if(x.rows[0]&&x.rows[0].j!=null){bytes+=x.rows[0].j.length;data=JSON.parse(x.rows[0].j)}
  if(o.h&&/pgrst.object/.test(o.h.accept||"")&&data.length!==1)err="expected 1 space, got "+data.length;c.release()}catch(e){err=e.message;if(c){try{await c.query("rollback");c.release()}catch{c.release(true)}}}
 const ms=performance.now()-t0,x=st[name]=st[name]||{n:0,bad:0,t:[],e:""};x.n++;x.t.push(ms);lat.push(ms);if(err){x.bad++;x.e=x.e||err.slice(0,110)}return{ok:!err,data}}
const rows=async(k,n,p)=>{if(!neu)return call(k,n,p);let a=[];for(let i=0;;i+=1000){const r=await call(k,n,`${p}&offset=${i}&limit=1000`);if(!r.ok)return r;a=a.concat(r.data);if(r.data.length<1000)return{ok:true,data:a}}};
const plots=Object.fromEntries((await db.query("select owner_id,min(id::text) p from plots group by 1")).rows.map(r=>[r.owner_id,r.p]));
const total=Object.fromEntries((await db.query("select org_id,count(*)::int c from records group by 1")).rows.map(r=>[r.org_id,r.c]));const opens=[];
async function user(n){const u=id("user",n),k=jwt(u),t0=performance.now(),rpc=(f,b={})=>call(k,"rpc "+f,"rpc/"+f,{body:b,method:"POST"});
 const [p]=neu?await Promise.all([call(k,"profile","profiles?select=*&id=eq."+u),rpc("is_platform_admin"),rpc("is_support_agent")]):[await call(k,"profile","profiles?select=*&id=eq."+u)];
 if(!neu){await rpc("is_platform_admin");await rpc("is_support_agent")}const me=(p.data||[])[0];if(!me)return opens.push(null);const staff=me.role!=="farmer";
 const extra=()=>Promise.all([call(k,"help lines","global_contacts?select=*&order=name"),call(k,"notices","notices?select=*&order=created_at.desc&limit=30"),call(k,"tickets","tickets?select=*&order=created_at.desc&limit=150")]);
 let okAll=true;if(me.org_id){const pull=Promise.all([call(k,"space","organizations?select=*"+(neu?"&id=eq."+me.org_id:""),{h:{accept:"application/vnd.pgrst.object+json"}}),rows(k,"plots","plots?select=*&order=code"+(neu?",id":"")),rows(k,"records","records?select=*&order=rec_date.desc"+(neu?",id":"")),call(k,"contacts","extension_contacts?select=*&order=name"),rpc("org_officers"),staff?rows(k,"team","profiles?select=*&order=full_name"+(neu?`,id&org_id=eq.${me.org_id}`:"")):null]);
  if(!neu)await pull;const [r]=await Promise.all([pull,extra()]);okAll=r.every(x=>!x||x.ok);if(staff&&r[2].ok&&r[2].data.length<total[me.org_id])cut++;}
 else{await extra();await Promise.all([call(k,"market","listings?select=*&order=created_at.desc"),call(k,"orders","market_orders?select=*&order=created_at.desc")])}
 opens.push(okAll?performance.now()-t0:null);
 call(k,"alerts","notifications?select=*&order=created_at.desc&limit=50");
 await Promise.all([call(k,"faq","kb_articles?select=*&status=eq.approved"),rpc("crop_learning"),rpc("product_learning"),rpc("pest_watch",{days:14})]);
 if(plots[u])await call(k,"save work","records?on_conflict=id",{body:[{id:id("L"+n,1),org_id:me.org_id,plot_id:plots[u],type:"note",item:"Checked",qty:0,rec_date:"2026-12-29",created_by:u}],h:{prefer:"resolution=merge-duplicates"}});
 if(n%3===0){const x=await call(k,"community","posts?select=*&order=pinned.desc,created_at.desc&limit=40"),ids=(x.data||[]).map?.(y=>y.id).join(",");if(ids)await Promise.all([call(k,"comments",`comments?select=*&post_id=in.(${ids})&order=created_at`),call(k,"likes",`post_likes?select=*&post_id=in.(${ids})`)])}}
const T=performance.now(),q=(a,p)=>{a=[...a].sort((x,y)=>x-y);return a.length?Math.round(a[Math.min(a.length-1,Math.floor(a.length*p))]):0};
const job=Promise.all(Array.from({length:1000},(_,i)=>new Promise(r=>setTimeout(r,i*20)).then(()=>user(i+1))));
await Promise.race([job,new Promise(r=>setTimeout(r,62000))]);const sec=(performance.now()-T)/1000,good=opens.filter(x=>x!=null);
console.log(`${neu?"NEW":"OLD"}: opened the app without any error ${good.length}/1000, typical ${q(good,.5)} ms, slowest 5% over ${q(good,.95)} ms. ${lat.length} requests in ${sec.toFixed(0)} s, failed ${Object.values(st).reduce((a,x)=>a+x.bad,0)}, ${Math.round(bytes/1e6)} MB sent, staff with records cut off: ${cut}`);
for(const [k,x] of Object.entries(st).sort((a,b)=>q(b[1].t,.95)-q(a[1].t,.95)).slice(0,9))console.log("  "+k.padEnd(24),"n",x.n,"mid",q(x.t,.5),"p95",q(x.t,.95),x.bad?`FAILED ${x.bad} ${x.e}`:"");
for(const [k,x] of Object.entries(st))if(x.bad)console.log("  ! "+k,x.bad,x.e);
await pool.end().catch(()=>{});await s.stop();process.exit(0);
