(function(){
const SC=window.__SC||{};const DB=SC.db||{};window.__DB=DB;window.__LOG=[];window.__RPC=[];
let uid=1;const gen=()=>"id"+(uid++)+"-"+Math.random().toString(16).slice(2,8);
class Q{constructor(t){this.t=t;this.f=[];this.mode="select";this.row=null;this.one=false;this.ord=[];this.lim=null}
 select(c,o){this.cnt=o&&o.count;this.head=o&&o.head;return this} gt(c,v){this.f.push(r=>r[c]>v);return this} range(a,b){this.rg=[a,b];return this} eq(c,v){this.f.push(r=>r[c]===v);return this} is(c,v){this.f.push(r=>(r[c]??null)===v);return this} neq(c,v){this.f.push(r=>r[c]!==v);return this}
 in(c,a){this.f.push(r=>a.includes(r[c]));return this} order(c,o){this.ord.push([c,o&&o.ascending===false?-1:1]);return this} limit(n){return this}
 single(){this.one=true;return this} maybeSingle(){this.one=true;return this}
 insert(r){this.mode="insert";this.row=r;return this} update(r){this.mode="update";this.row=r;return this}
 upsert(r){this.mode="upsert";this.row=r;return this} delete(){this.mode="delete";return this}
 then(res,rej){if(sessionStorage.getItem("hang"))return new Promise(()=>{});if(this.mode==="upsert"&&[].concat(this.row).some(r=>r.item==="REFUSED"))return Promise.resolve({data:null,error:{code:"42501",message:"not allowed"}}).then(res,rej);return Promise.resolve(this.run()).then(res,rej)}
 run(){const T=DB[this.t]=DB[this.t]||[];const m=r=>this.f.every(f=>f(r));let out;
  if(this.mode==="insert"||this.mode==="upsert"){const rows=[].concat(this.row).map(r=>({id:gen(),created_at:new Date().toISOString(),...(this.t==="records"?{updated_at:new Date().toISOString()}:{}),...r}));
   if(this.mode==="upsert")rows.forEach(r=>{const i=T.findIndex(x=>x.id===r.id);if(i>=0)T[i]={...T[i],...r};else T.push(r)});else rows.forEach(r=>T.push(r));
   window.__LOG.push([this.mode,this.t,rows]);out=rows}
  else if(this.mode==="update"){out=T.filter(m);out.forEach(r=>Object.assign(r,this.row));window.__LOG.push(["update",this.t,this.row])}
  else if(this.mode==="delete"){out=T.filter(m);DB[this.t]=T.filter(r=>!m(r));window.__LOG.push(["delete",this.t])}
  else{out=T.filter(m);if(this.t==="records"){out=out.slice().sort((a,b)=>{for(const [c,d] of this.ord){if(a[c]<b[c])return -d;if(a[c]>b[c])return d}return 0});window.__READ=(window.__READ||[]).concat([[this.head?"count":this.f.length?"changes":"all",this.rg&&this.rg[0]]])}const n=out.length;out=out.slice(this.rg?this.rg[0]:0,Math.min(this.rg?this.rg[1]+1:1e9,(this.rg?this.rg[0]:0)+1000));if(this.head)return{data:null,count:n,error:null}}
  if(SC.fail&&SC.fail[this.t])return{data:null,error:{message:SC.fail[this.t]}};
  return this.one?{data:out[0]||null,error:out[0]?null:{message:"no rows"}}:{data:out,error:null}}}
const RPC={is_platform_admin:()=>!!SC.platform,is_support_agent:()=>!!SC.agent,org_officers:()=>[],
 support_team:()=>DB.team||[],blocked_list:(a)=>(DB.blocks||[]).filter(b=>b.scope===a.sc).map(b=>({user_id:b.user_id,name:b.name,email:b.email,reason:b.reason})),
 set_block:(a)=>{const B=DB.blocks=DB.blocks||[];const i=B.findIndex(b=>b.user_id===a.uid&&b.scope===a.sc);if(a.on_){if(i<0)B.push({user_id:a.uid,scope:a.sc,reason:a.why,name:"Blocked "+a.uid,email:a.uid+"@x.com"})}else if(i>=0)B.splice(i,1);return null},
 ext_spaces:()=>DB.extspaces||[],ext_linked_spaces:()=>DB.extspaces||[],crop_learning:()=>[],product_learning:()=>[],pest_watch:()=>[],
 set_plot_photo:(a)=>{const p=(DB.plots||[]).find(x=>x.id===a.pid||x.id===a.plot_id);if(p)p.photo_url=a.url||a.photo_url||a.path;return null},
 platform_stats:()=>({users:5,orgs:2}),platform_orgs:()=>DB.orgs_all||[],platform_users:()=>[],platform_agents:()=>DB.team||[]};
const cl={
 from:t=>new Q(t),
 rpc:(n,a)=>{window.__RPC.push([n,a]);const f=RPC[n];let d=null;try{d=f?f(a||{}):null}catch(e){return Promise.resolve({data:null,error:{message:e.message}})}return Promise.resolve({data:d,error:null})},
 auth:{getSession:()=>Promise.resolve({data:{session:SC.nosession?null:{user:{id:SC.uid,email:SC.email}}}}),
  onAuthStateChange:cb=>{setTimeout(()=>cb(SC.nosession?"SIGNED_OUT":"SIGNED_IN",SC.nosession?null:{user:{id:SC.uid,email:SC.email}}),50);return{data:{subscription:{unsubscribe(){}}}}},
  signOut:()=>Promise.resolve({}),signUp:(a)=>{window.__SIGNUP=a;return Promise.resolve({data:{user:{id:"n"},session:null},error:null})},
  signInWithPassword:()=>Promise.resolve({data:{},error:{message:"Invalid login credentials"}}),resetPasswordForEmail:()=>Promise.resolve({}),updateUser:()=>Promise.resolve({data:{},error:null}),signInWithOAuth:()=>Promise.resolve({})},
 storage:{from:b=>({upload:(p,f,o)=>{if(SC.uploadFail)return Promise.resolve({data:null,error:{message:SC.uploadFail}});(window.__UP=window.__UP||[]).push([b,p,f&&f.size]);return Promise.resolve({data:{path:p},error:null})},
  getPublicUrl:p=>({data:{publicUrl:"https://x.supabase.co/storage/v1/object/public/"+b+"/"+p}}),createSignedUrl:(p)=>Promise.resolve({data:{signedUrl:"https://x.supabase.co/s/"+b+"/"+p},error:null}),remove:()=>Promise.resolve({})})},
 functions:{invoke:(n,o)=>Promise.resolve({data:{reply:"ok"},error:null})},
 channel:()=>({on(){return this},subscribe(){return this}}),removeChannel(){}};
window.supabase={createClient:()=>cl};
})();
