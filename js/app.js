/* ===== Settings now live in config.js (Supabase URL and keys, push key, public URL) ===== */
const CFG=window.PLOTTAG_CONFIG||{};
const APP_VERSION="1.1.0",CONTACT={email:CFG.CONTACT_EMAIL||"",linkedin:(CFG.CONTACT_LINKEDIN||"").replace(/^(?!https?:)(?=.)/,"https://"),name:CFG.CONTACT_NAME||"PlotTag"};
const _loc0=location.hash+location.search;let justVerified=/(^|[#&?])type=(signup|email_change|invite)/.test(_loc0),verifiedMsg="",verifyErr=((_loc0.match(/error_description=([^&]+)/)||[])[1])||"";
const SUPABASE_URL=CFG.SUPABASE_URL||"https://kclhxjflxzaqmyxmfmkg.supabase.co";
const SUPABASE_ANON_KEY=CFG.SUPABASE_ANON_KEY||"sb_publishable_03SG2y0ehS0lP2sHO2Y9lQ_wW25eEYm";
/* =============================================================== */
const LAT0=-26.5686,LON0=31.2036; // only used for the sample plot on the welcome page
const PUBLIC_URL=CFG.PUBLIC_URL||"",SITE=PUBLIC_URL||location.origin+location.pathname; // empty = QR codes point to the page you are on
const VAPID_PUBLIC_KEY=CFG.VAPID_PUBLIC_KEY||"BN-xuJO1Y9FSxMkPscYbwtMJJ_zyp8wKWFvBosPHPB2DLya8pvzx_kfHH3nxhNXc2_RTRlafcfP1tp0nGSFD3Uk";
const $=s=>document.querySelector(s);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const today=()=>{const d=new Date();return new Date(d-d.getTimezoneOffset()*6e4).toISOString().slice(0,10)}; // the date where the farmer is, not in UTC
const addDays=(d,n)=>new Date(new Date(d).getTime()+n*864e5).toISOString().slice(0,10);
const ls=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));return true}catch(e){return false}},lg=k=>{try{return JSON.parse(localStorage.getItem(k))}catch(e){return null}};
/* Load a helper file only when it is needed. later() waits until the page is open and idle. */
const need=(src,name)=>window[name]?Promise.resolve():need[src]||(need[src]=new Promise((ok,no)=>{const s=document.createElement("script");s.src=src;s.onload=ok;s.onerror=()=>{delete need[src];no(new Error("Could not load. Check your connection."))};document.head.appendChild(s)}));
const later=f=>{const g=()=>(window.requestIdleCallback||setTimeout)(f,{timeout:4000});document.readyState==="complete"?g():addEventListener("load",g)};
const ready=!SUPABASE_URL.includes("PASTE")&&window.supabase;
let baseUrl=SUPABASE_URL;try{baseUrl=new URL(SUPABASE_URL.trim()).origin}catch(e){}
const sb=ready?supabase.createClient(baseUrl,SUPABASE_ANON_KEY.trim()):null;
let me=null,org=null,plots=[],recs=[],team=[],contacts=[],officers=[],sel=null,net=navigator.onLine,mode="in",pfEdit=null,vw=null,once=false;
const staff=()=>me&&me.role!=="farmer",admin=()=>me&&me.role==="admin";
const toast=m=>{if(/error|failed|could not|denied|permission|invalid/i.test(m)&&typeof logErr==="function")logErr(m,"toast");const t=$("#toast");t.textContent=m;t.classList.add("on");clearTimeout(toast.t);toast.t=setTimeout(()=>t.classList.remove("on"),3200)};
if(!ready){const why=[];if(!window.PLOTTAG_CONFIG)why.push("config.js did not load. Is it uploaded in the same folder as index.html?");else if(SUPABASE_URL.includes("PASTE")||SUPABASE_ANON_KEY.includes("PASTE"))why.push("config.js still has the PASTE_ placeholders.");if(!window.supabase)why.push("lib/supabase.js did not load. Upload the lib folder.");
 $("#cfg").textContent="Setup needed: "+(why.join(" ")||"check config.js.");$("#cfg").classList.remove("hide")}

/* ---------- crop knowledge (general guidance) ---------- */
// d=days to harvest, t=best temp C, w=mm water per week, ph=soil pH range, tender=frost tender, wk=Wikipedia title
const KB={
Tomato:{f:"Solanaceae",d:[75,100],t:[18,27],tender:1,w:25,ph:[6,6.8],pests:["Whitefly","Aphid","Tuta absoluta","Two-spotted spider mite"],dis:["Early blight|Alternaria solani","Late blight|Phytophthora infestans","Bacterial wilt|Ralstonia solanacearum","Blossom end rot"],tip:"Stake plants, mulch, and water evenly to prevent blossom-end rot and split fruit."},
Spinach:{f:"Amaranthaceae",d:[40,60],t:[10,24],w:25,ph:[6.5,7.5],pests:["Aphid","Leaf miner"],dis:["Downy mildew","Cercospora leaf spot|Cercospora"],tip:"Spinach bolts in heat. Sow in the cool season and harvest outer leaves often."},
Cabbage:{f:"Brassicaceae",d:[70,120],t:[15,22],w:25,ph:[6,7],pests:["Diamondback moth","Aphid","Cutworm"],dis:["Black rot|Xanthomonas campestris","Clubroot|Plasmodiophora brassicae"],tip:"Rotate away from other brassicas for 3 years to reduce clubroot and black rot."},
Onion:{f:"Amaryllidaceae",d:[90,150],t:[13,24],w:25,ph:[6,7],pests:["Thrips","Onion fly|Delia antiqua"],dis:["Downy mildew","Purple blotch|Alternaria porri","White rot|Stromatinia cepivora"],tip:"Keep beds weed-free. Stop watering when tops fall over, then cure bulbs before storage."},
Carrot:{f:"Apiaceae",d:[70,100],t:[16,24],w:25,ph:[6,6.8],pests:["Carrot fly|Psila rosae","Root-knot nematode|Meloidogyne"],dis:["Alternaria leaf blight|Alternaria dauci"],tip:"Loose, stone-free soil prevents forked roots. Thin seedlings early."},
"Green pepper":{wk:"Bell pepper",f:"Solanaceae",d:[70,90],t:[20,30],tender:1,w:25,ph:[6,6.8],pests:["Aphid","Thrips","Two-spotted spider mite"],dis:["Bacterial spot|Xanthomonas campestris pv. vesicatoria","Phytophthora blight|Phytophthora capsici"],tip:"Peppers drop flowers in extreme heat or cold. Mulch and give steady moisture."},
Maize:{f:"Poaceae",d:[90,130],t:[18,32],tender:1,w:30,ph:[5.8,7],pests:["Fall armyworm","Stem borer|Busseola fusca"],dis:["Grey leaf spot|Cercospora zeae-maydis","Maize streak virus"],tip:"Scout whorls for armyworm every few days. Side-dress nitrogen at knee height."},
Beans:{wk:"Common bean",f:"Fabaceae",d:[55,75],t:[16,27],tender:1,w:20,ph:[6,7],pests:["Aphid","Bean fly|Ophiomyia phaseoli"],dis:["Bean rust|Uromyces appendiculatus","Angular leaf spot|Pseudocercospora griseola"],tip:"Beans fix their own nitrogen, so skip heavy nitrogen fertiliser. Avoid working wet plants."},
Potato:{f:"Solanaceae",d:[90,120],t:[15,20],tender:1,w:25,ph:[5,6.5],pests:["Potato tuber moth|Phthorimaea operculella","Aphid"],dis:["Late blight|Phytophthora infestans","Early blight|Alternaria solani","Bacterial wilt|Ralstonia solanacearum"],tip:"Hill soil over tubers to stop greening and tuber-moth damage. Use clean seed potatoes."}
};
const CROPS=Object.keys(KB),COL={Tomato:0xd9462f,Spinach:0x3fae49,Cabbage:0x8fcf7a,Onion:0xd9b25a,Carrot:0xef8a1f,"Green pepper":0xc9302c,Maize:0xc9c04a,Beans:0x4f9a3a,Potato:0xb69a63};
const TL={planting:"Planting",germination:"Germination check",input:"Fertiliser or spray",irrigation:"Watering",pest:"Pest or disease seen",soil_test:"Soil test",harvest:"Harvest",note:"Note"};

/* ---------- live weather and real photos from the web ---------- */
async function wxFor(lat,lng){const key="plottag.wx"+(+lat).toFixed(2)+","+(+lng).toFixed(2);
 try{const r=await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current=temperature_2m,relative_humidity_2m,precipitation,cloud_cover,wind_speed_10m,is_day,weather_code&daily=temperature_2m_max,temperature_2m_min,precipitation_sum&forecast_days=7&timezone=auto`);const d=await r.json();
 const o={cur:{t:d.current.temperature_2m,rh:d.current.relative_humidity_2m,rain:d.current.precipitation,cloud:d.current.cloud_cover,wind:d.current.wind_speed_10m,day:d.current.is_day,code:d.current.weather_code},days:d.daily.time.map((x,i)=>({d:x,tmax:d.daily.temperature_2m_max[i],tmin:d.daily.temperature_2m_min[i],rain:d.daily.precipitation_sum[i]}))};ls(key,o);return o}catch(e){return lg(key)}}
async function wiki(t){const k="plottag.w:"+t;try{const c=sessionStorage.getItem(k);if(c)return JSON.parse(c)}catch(e){}
 try{const r=await fetch("https://en.wikipedia.org/api/rest_v1/page/summary/"+encodeURIComponent(t.replace(/ /g,"_")));const d=await r.json();const o={img:d.thumbnail?.source,txt:d.extract,url:d.content_urls?.desktop?.page};try{sessionStorage.setItem(k,JSON.stringify(o))}catch(e){}return o}catch(e){return{}}}

/* ---------- 3D viewer: satellite ground, farmer’s photo on the plot, live weather ---------- */
function makeViewer(cv){try{
 const R=new THREE.WebGLRenderer({canvas:cv,antialias:true}),sc=new THREE.Scene(),cam=new THREE.PerspectiveCamera(38,1,.1,100);R.setPixelRatio(Math.min(devicePixelRatio,2));
 const hemi=new THREE.HemisphereLight(0xffffff,0x6b5a40,.9),sun=new THREE.DirectionalLight(0xfff1d0,1);sun.position.set(6,10,4);sc.add(hemi,sun);
 const G=new THREE.Group();sc.add(G);const SIZE=16;let rain=null,clouds=[],ry=-.6,rx=.8,dist=9,drag=false,lx=0,ly=0,tgt=new THREE.Vector3(),t=0;
 const qc=document.createElement("canvas");qc.width=qc.height=64;const q=qc.getContext("2d");q.fillStyle="#fff";q.fillRect(0,0,64,64);q.fillStyle="#111";for(let i=0;i<8;i++)for(let j=0;j<8;j++)if((i*7+j*13+i*j)%3===0||(i<2&&j<2)||(i>5&&j<2)||(i<2&&j>5))q.fillRect(i*8,j*8,8,8);const qt=new THREE.CanvasTexture(qc);
 const size=()=>{const w=cv.clientWidth,h=cv.clientHeight;if(!w||!h)return;R.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix()};addEventListener("resize",size);
 function show(p,w){size();while(G.children.length)G.remove(G.children[0]);rain=null;clouds=[];
  const lat=p.lat??LAT0,lng=p.lng??LON0,Z=18,n=2**Z,r0=lat*Math.PI/180,fx=(lng+180)/360*n,fy=(1-Math.log(Math.tan(r0)+1/Math.cos(r0))/Math.PI)/2*n,tx=Math.floor(fx),ty=Math.floor(fy);
  const mpu=156543.03*Math.cos(r0)/n*256*3/SIZE;
  const gm=new THREE.MeshLambertMaterial({color:0x6e7a45}),gr=new THREE.Mesh(new THREE.PlaneGeometry(SIZE,SIZE),gm);gr.rotation.x=-Math.PI/2;G.add(gr);
  const cn=document.createElement("canvas");cn.width=cn.height=768;const cx=cn.getContext("2d");let left=9;const fin=()=>{if(--left===0){const tt=new THREE.CanvasTexture(cn);tt.anisotropy=4;gm.map=tt;gm.color.set(0xffffff);gm.needsUpdate=true}};
  for(let i=0;i<3;i++)for(let j=0;j<3;j++){const im=new Image();im.crossOrigin="anonymous";im.onload=()=>{cx.drawImage(im,i*256,j*256);fin()};im.onerror=fin;im.src=`https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${Z}/${ty-1+j}/${tx-1+i}`}
  const bx=(fx-tx-.5)*SIZE/3,bz=(fy-ty-.5)*SIZE/3,s=Math.max(1.6,Math.min(4,Math.sqrt(p.area_m2||100)/mpu));
  const bed=new THREE.Mesh(new THREE.BoxGeometry(s,.16,s),new THREE.MeshLambertMaterial({color:0x5a3d26}));bed.position.set(bx,.08,bz);G.add(bed);
  if(p.photo_url){new THREE.TextureLoader().setCrossOrigin("anonymous").load(p.photo_url,tt=>{const a=tt.image.width/tt.image.height,pw=a>=1?s*.94:s*.94*a,ph=a>=1?s*.94/a:s*.94;const m=new THREE.Mesh(new THREE.PlaneGeometry(pw,ph),new THREE.MeshBasicMaterial({map:tt}));m.rotation.x=-Math.PI/2;m.position.set(bx,.17,bz);G.add(m)},undefined,()=>{})}
  else{const col=COL[p.crop]||0x4fa04a;for(let k=0;k<4;k++)for(let m=0;m<6;m++){const h=.12+Math.random()*.1,c=new THREE.Mesh(new THREE.IcosahedronGeometry(h,0),new THREE.MeshLambertMaterial({color:col}));c.position.set(bx-s*.38+m*s*.15,.16+h*.8,bz-s*.36+k*s*.24);G.add(c)}}
  const st=new THREE.Mesh(new THREE.BoxGeometry(.05,.9,.05),new THREE.MeshLambertMaterial({color:0xdddddd}));st.position.set(bx+s/2,.45,bz+s/2);G.add(st);
  const tg=new THREE.Mesh(new THREE.BoxGeometry(.42,.42,.04),new THREE.MeshBasicMaterial({map:qt}));tg.position.set(bx+s/2,1.05,bz+s/2);G.add(tg);
  const c=(w?.cur.cloud??20)/100,day=w?w.cur.day!==0:true;
  R.setClearColor(new THREE.Color(day?0x9fc3e6:0x0b1320).lerp(new THREE.Color(0x8d98a3),c*.6));sun.intensity=(day?1:.2)*(1-.45*c);hemi.intensity=day?.9:.35;
  for(let i=0;i<Math.round(c*6);i++){const cl=new THREE.Mesh(new THREE.SphereGeometry(1,10,8),new THREE.MeshLambertMaterial({color:0xffffff,transparent:true,opacity:.85}));cl.scale.set(2+Math.random()*1.5,.5,1.2);cl.position.set(Math.random()*12-6,4+Math.random(),Math.random()*10-5);clouds.push(cl);G.add(cl)}
  if(w&&w.cur.rain>0){const N=500,pos=new Float32Array(N*3);for(let i=0;i<N;i++){pos[i*3]=Math.random()*14-7;pos[i*3+1]=Math.random()*5;pos[i*3+2]=Math.random()*14-7}const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.BufferAttribute(pos,3));rain=new THREE.Points(g,new THREE.PointsMaterial({color:0xcfe3ff,size:.05}));G.add(rain)}
  tgt.set(bx,0,bz)}
 cv.addEventListener("pointerdown",e=>{drag=true;lx=e.clientX;ly=e.clientY;cv.setPointerCapture(e.pointerId)});cv.addEventListener("pointerup",()=>drag=false);
 cv.addEventListener("pointermove",e=>{if(drag){ry-=(e.clientX-lx)*.008;rx=Math.max(.25,Math.min(1.35,rx+(e.clientY-ly)*.006));lx=e.clientX;ly=e.clientY}});
 cv.addEventListener("wheel",e=>{e.preventDefault();dist=Math.max(4,Math.min(18,dist+e.deltaY*.01))},{passive:false});
 const rm=matchMedia("(prefers-reduced-motion:reduce)").matches;
 (function loop(){requestAnimationFrame(loop);if(!cv.offsetParent)return;t+=.03;if(!drag&&!rm)ry+=.0015;
  cam.position.set(tgt.x+Math.sin(ry)*Math.cos(rx)*dist,Math.sin(rx)*dist,tgt.z+Math.cos(ry)*Math.cos(rx)*dist);cam.lookAt(tgt);
  if(rain){const a=rain.geometry.attributes.position;for(let i=0;i<a.count;i++){let y=a.getY(i)-.12;if(y<0)y=5;a.setY(i,y)}a.needsUpdate=true}
  clouds.forEach((c,i)=>{c.position.x+=.003*(1+i%3);if(c.position.x>7)c.position.x=-7});R.render(sc,cam)})();
 return{show}}catch(e){cv.classList.add("hide");return{show(){}}}}
function showHero(){}

/* ---------- screens ---------- */
function gate(g){splashOff();const app=g==="app";$("#hero").classList.toggle("hide",app||g==="visit");$("#authsec").classList.toggle("hide",g!=="auth");$("#orgsec").classList.toggle("hide",g!=="org");$("#visitsec").classList.toggle("hide",g!=="visit");$("#app").classList.toggle("hide",!app);
 ["#menu","#fab","#tabs"].forEach(x=>$(x).classList.toggle("hide",!app));$("#dact").classList.toggle("hide",!app||!(me&&me.org_id));$("#out").classList.toggle("hide",!me);
 $("#tt").classList.toggle("hide",!staff());$("#ti").classList.toggle("hide",!(staff()||(me&&(me.platform||me.agent))));$("#tp").classList.toggle("hide",!(me&&me.platform));$("#tb").classList.toggle("hide",!admin());$("#chpw").classList.toggle("hide",!me);
 $("#who").textContent=me?(me.full_name||me.email)+" · "+me.role+(org?" · "+org.name:""):"";if(!app&&g!=="visit")showHero();if(!app)closeDrawer();document.querySelector("nav").classList.toggle("hide",g==="auth");$("#bnav").classList.toggle("hide",!app);document.body.classList.toggle("app",app);if(app)roleUI();sideSync()}
let pOpen=false,pTab="over",picking=false;
function view(v){if(v==="plots"&&!picking)pOpen=false;$("#v-plots").classList.toggle("open",pOpen);if(typeof featView==="function"&&!featView(v)){toast("This isn’t turned on for your space");v="home"}["plots","dash","ext","team","notes","inbox","plat","alerts","bill","home","market","settings","learn","community","faq","support","tasks","crops"].forEach(x=>$("#v-"+x).classList.toggle("hide",x!==v));document.querySelectorAll("#tabs button").forEach(b=>b.setAttribute("aria-selected",b.dataset.v===v));
 if(v==="dash")dash();if(v==="ext")ext();if(v==="team")teamV();if(v==="notes")notesV();if(v==="inbox")inboxV();if(v==="plat")platV();if(v==="alerts")alertsV();if(v==="bill")billV();if(v==="home")homeV();if(v==="market")marketV();if(v==="settings")settingsV();if(v==="learn")learnV();if(v==="community")communityV();if(v==="faq")faqV();if(v==="support")supportV();if(v==="plots"&&P(sel))detail();closeDrawer();navSync(v);scrollTo({top:0})}
document.querySelectorAll("#tabs button").forEach(b=>b.onclick=()=>view(b.dataset.v));

/* ---------- auth ---------- */
$("#tl").onclick=()=>setMode("in");$("#ts").onclick=()=>setMode("up");
function setMode(m){mode=m;$("#tl").setAttribute("aria-selected",m==="in");$("#ts").setAttribute("aria-selected",m==="up");$("#nm").classList.toggle("hide",m==="in");$("#asubmit").textContent=m==="in"?"Sign in":"Create free account";$("#at").textContent=m==="in"?"Welcome back":"Join PlotTag";$("#asub").textContent=m==="in"?"Sign in to your farm records.":"It takes a minute. No payment needed.";$("#fpw").classList.toggle("hide",m!=="in");$("#tosrow").classList.toggle("hide",m!=="up");$("#ap").autocomplete=m==="in"?"current-password":"new-password"}
$("#pwt").onclick=()=>{const p=$("#ap"),h=p.type==="password";p.type=h?"text":"password";$("#pwt").textContent=h?"Hide":"Show"};
$("#af").onsubmit=async e=>{e.preventDefault();if(!sb)return toast("Add your Supabase keys first");const email=$("#ae").value.trim(),password=$("#ap").value;
 if(mode==="up"&&!$("#tos").checked)return toast("Please read and accept the Privacy Notice and Terms of Use");
 if(needCap()&&!capTok)return toast("Please complete the “I am not a robot” check");
 const co=needCap()?{captchaToken:capTok}:{};let r;
 if(mode==="in")r=await sb.auth.signInWithPassword({email,password,options:co});
 else{r=await sb.auth.signUp({email,password,options:{...co,emailRedirectTo:SITE,data:{full_name:$("#an").value.trim(),terms_version:TERMS_VERSION,terms_accepted_at:new Date().toISOString()}}});
  if(!r.error&&!r.data.session){capReset();return toast("Account created. Open the email we sent and tap the link. You will come back here to sign in.")}}
 if(r.error){capReset();toast(r.error.message)}};
$("#out").onclick=async()=>{const w=recs.filter(r=>!r.sync).length,id=me&&me.id;if(w&&net)await push(true);const left=recs.filter(r=>!r.sync).length;
 if(left&&!confirm(left+" record(s) are not saved online yet. They stay on this phone until you sign in again. Sign out?"))return;
 if(id)["me","c","x"].concat(left?[]:["p"]).forEach(k=>localStorage.removeItem("plottag."+k+"."+id));localStorage.removeItem("plottag.learn");await sb.auth.signOut()};
$("#fc").onsubmit=async e=>{e.preventDefault();const r=await sb.rpc("create_org",{org_name:$("#on").value,my_phone:$("#op").value||null});if(r.error)return toast(r.error.message);sb.auth.getSession().then(x=>onSession(x.data.session))};
$("#fj").onsubmit=async e=>{e.preventDefault();const r=await sb.rpc("join_org",{code:$("#oj").value,my_phone:$("#oq").value||null});if(r.error)return toast(r.error.message);sb.auth.getSession().then(x=>onSession(x.data.session))};
async function onSession(s){if(s&&justVerified){justVerified=false;verifiedMsg="Email confirmed. Please sign in with your email and password.";await sb.auth.signOut();return}
 if(!s){me=org=null;remind();plots=[];recs=[];team=[];contacts=[];officers=[];once=false;const pid=new URLSearchParams(location.search).get("p")||protoId();if(pid)openVisitor(pid);else{gate("auth");showVerified()}return}
 const uid=s.user.id;if(opening===uid)return;opening=uid;try{await openApp(s.user)}finally{opening=null}}
let opening=null;
async function openApp(u){const k="plottag.me."+u.id,old=lg(k),here=()=>me&&me.id===u.id;let shown=false,prof=null,roles={};
 // Someone who used the app on this phone before sees their saved farm at once. Fresh data replaces it a moment later.
 if(old&&old.org_id&&old.terms_version&&loadCache(u.id)){me={...old,email:u.email};extraCached();gate("app");view("home");refresh();openLinks();shown=true}
 if(net){const [r,pa,ag]=await Promise.all([sb.from("profiles").select("*").eq("id",u.id).single(),sb.rpc("is_platform_admin"),sb.rpc("is_support_agent")]);if(shown&&!here())return;
  prof=r.data;if(r.error&&!shown)toast("Profile: "+r.error.message);roles={platform:pa.data===true,agent:ag.data===true};if(prof)ls(k,{...prof,...roles})}
 if(!prof){prof=old;if(old)roles={platform:!!old.platform,agent:!!old.agent}}if(!prof)return toast("No profile found. Run the SQL files in Supabase.");
 if(shown&&(prof.org_id!==old.org_id||prof.role!==old.role||roles.platform!==!!old.platform||roles.agent!==!!old.agent))shown=false;
 me={...prof,...roles,email:u.email};
 if(!me.org_id){if(me.platform||me.agent||me.role==="market"){org=null;plots=[];recs=[];await extra();gate("app");view(me.platform?"plat":me.agent?"inbox":"home");welcome();alertsLoad(true);return}gate("org");return}
 if(!shown)loadCache(me.id);
 await Promise.all([pull(),extra()]);if(!here())return;
 if(!shown){gate("app");view("home");refresh();welcome();openLinks()}else if(!typing())refresh();
 alertsLoad(true);learnLoad()}
const typing=()=>{const a=document.activeElement;return !!document.querySelector("dialog[open]")||!!(a&&/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)&&a.closest("#app"))};
function openLinks(){const sp=new URLSearchParams(location.search),q=sp.get("plot"),pp=sp.get("p")||protoId();if(pp)openScanned(pp);else if(q)openCode(q);const vv=sp.get("v");if(vv&&["plots","dash","ext","team","notes","inbox","alerts","bill","market","settings","home","learn","community","faq","support","tasks","crops"].includes(vv))view(vv);else if(vv==="scan")$("#scan").click();else if(vv==="add")openPlotForm();else if(vv==="help"){$("#help").showModal();helpMenu()}else if(vv==="note")quickNote();const sh=sp.get("share_text")||sp.get("share_title");if(sh){$("#help").showModal();helpMenu();$("#hq").value=sh}}
function boot(){setTimeout(()=>document.documentElement.classList.add("pics"));$("#asubmit").disabled=false;if(sb){sb.auth.getSession().then(r=>onSession(r.data.session));sb.auth.onAuthStateChange((ev,s)=>{if(ev==="PASSWORD_RECOVERY")setTimeout(openPw,500);else if(ev==="SIGNED_IN"&&s&&me&&me.id===s.user.id)return;else if(ev==="SIGNED_IN"||ev==="SIGNED_OUT")onSession(s)})}else gate("auth")}

/* ---------- sync ---------- */
let recsAt=null,recsFull=0; // newest change already on this device, and when everything was last downloaded
/* Unsent work is stored on its own first, so a full phone storage can never lose it. */
function cache(){const o={org,plots,contacts,officers,team},w=recs.filter(r=>!r.sync),k="plottag.c."+me.id;
 if(!ls("plottag.p."+me.id,w)){try{localStorage.removeItem(k)}catch(e){}if(!ls("plottag.p."+me.id,w))toast("This phone’s storage is full. Go online now to save your work.")}
 if(!ls(k,{...o,recs,recsAt,recsFull}))ls(k,{...o,recs:recs.slice().sort((a,b)=>b.rec_date.localeCompare(a.rec_date)).slice(0,1500),recsAt:null,recsFull:0})}
function loadCache(id){const c=lg("plottag.c."+id),w=lg("plottag.p."+id)||[];if(!c||!c.org)return false;({org,plots,contacts,officers,team}=c);recs=merge(c.recs||[],w.concat((c.recs||[]).filter(r=>!r.sync)));recsAt=c.recsAt||null;recsFull=c.recsFull||0;return true}
const merge=(base,top)=>{const m=new Map(base.map(x=>[x.id,x]));top.forEach(x=>m.set(x.id,x));return [...m.values()].sort((a,b)=>a.rec_date<b.rec_date?1:a.rec_date>b.rec_date?-1:0)};
/* The server sends at most 1,000 rows at a time, so ask for the next page until there are no more. */
async function allRows(q){const out=[];for(let i=0;;i+=1000){const r=await q().range(i,i+999);if(r.error)return r;out.push(...r.data);if(r.data.length<1000)return{data:out,error:null}}}
async function pullRecs(){const R=()=>sb.from("records"),have=recs.filter(x=>x.sync),mark=(L,full)=>{const t=L.reduce((a,x)=>x.updated_at>a?x.updated_at:a,"");recsAt=t||null;if(full)recsFull=Date.now();return{data:L,error:null}};
 if(recsAt&&have.length&&Date.now()-recsFull<864e5){const since=new Date(new Date(recsAt)-12e4).toISOString(); // only what changed, with 2 minutes of overlap
  const [d,n]=await Promise.all([allRows(()=>R().select("*").gt("updated_at",since).order("updated_at").order("id")),R().select("id",{count:"exact",head:true})]);
  if(!d.error&&!n.error){const L=merge(have,d.data);if(L.length===n.count)return mark(L)}} // a different number means something was deleted: download all
 const r=await allRows(()=>R().select("*").order("rec_date",{ascending:false}).order("id"));return r.error?r:mark(r.data,true)}
async function pull(){if(!net||!sb)return;const who=me.id;try{await push(true);const f=t=>sb.from(t).select("*");
 const [o,p,r,c,of,tm]=await Promise.all([f("organizations").eq("id",me.org_id).single(),allRows(()=>f("plots").order("code").order("id")),pullRecs(),f("extension_contacts").order("name"),sb.rpc("org_officers"),staff()?allRows(()=>f("profiles").eq("org_id",me.org_id).order("full_name").order("id")):Promise.resolve({data:[me]})]);
 if(!me||me.id!==who)return;for(const x of [o,p,r,c,of,tm])if(x.error)throw x.error;
 org=o.data;plots=p.data;recs=merge(r.data.map(x=>({...x,sync:true})),recs.filter(x=>!x.sync));contacts=c.data;officers=of.data||[];team=tm.data;cache()}
 catch(e){toast("Server said: "+(e.message||"no connection")+". Showing saved data.")}}
const upRecs=L=>sb.from("records").upsert(L.map(({sync,err,updated_at,...x})=>({...x,created_by:x.created_by||me.id})));
async function push(q){const w=recs.filter(r=>!r.sync&&!(q&&r.err));if(!w.length||!net||!sb)return;let ok=0,msg="";
 for(let i=0;i<w.length;i+=200){const L=w.slice(i,i+200),r=await upRecs(L);if(!r.error){L.forEach(x=>{x.sync=true;delete x.err});ok+=L.length;continue}
  msg=r.error.message;if(!r.error.code)break; // no signal: try again later
  for(const x of L){const y=await upRecs([x]);if(!y.error){x.sync=true;delete x.err;ok++}else if(y.error.code){x.err=y.error.message}}} // one bad record must not block the rest
 cache();if(msg&&!q)toast("Sync failed: "+msg);else if(ok&&!q)toast(ok+" record"+(ok>1?"s":"")+" synced")}
let syncing=null;function syncNow(){return syncing||(syncing=(async()=>{await push();await Promise.all([pull(),extra()]);if(me)refresh()})().finally(()=>syncing=null))}
$("#sync").onclick=syncNow;
addEventListener("online",()=>{net=true;if(me){status();syncNow()}});addEventListener("offline",()=>{net=false;if(me)status();toast("Offline. Records are saved on this device.")});
setInterval(()=>{if(me&&net&&recs.some(r=>!r.sync&&!r.err))syncNow()},20000);
function status(){const n=recs.filter(r=>!r.sync).length,e=$("#net");e.textContent=net?"Online":"Offline";e.className="pill"+(net?"":" off");$("#pend").textContent=n+" waiting"}

/* ---------- plots ---------- */
const P=id=>plots.find(p=>p.id===id),M=id=>team.find(t=>t.id===id);
function refresh(){status();applyFeatures();if(!$("#v-home").classList.contains("hide"))homeV();$("#tt").classList.toggle("hide",!staff());
 $("#plots").innerHTML=plots.map(p=>`<button class="plot" data-id="${p.id}" aria-pressed="${p.id===sel}"><span class="th" style="${plotPic(p)}"></span><span><b>${esc(p.name||p.code)}</b><small>${esc(p.crop)} · ${esc(p.code)}${staff()&&M(p.owner_id)?" · "+esc(M(p.owner_id).full_name):""}</small></span><span class="chip dim" style="flex:none">${growState(p).day!=null?"Day "+growState(p).day:"Not planted"}</span></button>`).join("")||`<p class="mute">No plots yet. Add your first one to start.</p>`;
 document.querySelectorAll(".plot").forEach(b=>b.onclick=()=>pick(b.dataset.id));
 $("#dwrap").classList.toggle("hide",!plots.length);
 if(plots.length){if(!P(sel))sel=plots[0].id;detail()}
 if(!plots.length&&!once&&!staff()&&!(org&&org.kind==="extension")){once=true;openPlotForm()}}
function pick(id,tab){if(id!==sel||tab)setTab(tab||"over");sel=id;pOpen=picking=true;refresh();view("plots");picking=false}
function setTab(t){pTab=t;document.querySelectorAll("#ptabs button").forEach(b=>b.setAttribute("aria-selected",b.dataset.t===t));document.querySelectorAll("#dwrap>[data-s]").forEach(d=>d.classList.toggle("hide",d.dataset.s!==t))}
document.querySelectorAll("#ptabs button").forEach(b=>b.onclick=()=>setTab(b.dataset.t));setTab("over");
$("#pback").onclick=()=>view("plots");$("#padd").onclick=()=>openPlotForm();
const plotPic=p=>`background-image:url('${esc(p.photo_url||PHOTOS[[...(p.code||"")].reduce((a,c)=>a+c.charCodeAt(0),0)%PHOTOS.length])}')`;
const dueTxt=d=>{const t=today();return d<t?`<span style="color:var(--bad)">Overdue, ${dShort(d)}</span>`:d===t?"Today":d===addDays(t,1)?"Tomorrow":dShort(d)};
const taskRow=r=>`<div class="task"><button class="chk" data-done="${r.id}" aria-label="Mark done: ${esc(r.item)}"></button><div><b>${esc(r.item||TL[r.type])}</b><span class="mute">${esc(TL[r.type]||r.type)} · ${esc((P(r.plot_id)||{}).name||"")} · ${dueTxt(r.rec_date)}</span></div></div>`;
function bindDone(root){root.querySelectorAll("[data-done]").forEach(b=>b.onclick=()=>{const r=recs.find(x=>x.id===b.dataset.done);if(!r)return;r.status="done";if(r.rec_date>today())r.rec_date=today();r.sync=false;cache();toast("Done. Saved in the journal.");refresh();if(net)push().then(refresh)})}
function openCode(c){const p=plots.find(x=>x.code.toLowerCase()===String(c).trim().toLowerCase());if(!p)return toast("No plot with code "+c+" in your space");pick(p.id);toast("Opened "+p.code)}
const opts=(a,v)=>a.map(x=>{const[val,l]=Array.isArray(x)?x:[x,x];return`<option value="${esc(val)}"${val===v?" selected":""}>${esc(l)}</option>`}).join("");
const fld=(id,l,h,c)=>`<div${c?` class="${c}"`:""}><label for="${id}">${l}</label>${h}</div>`;
function openPlotForm(p){p=p||{};pfEdit=p.id||null;const f=$("#pf"),new_=!pfEdit;
 f.innerHTML=`<h2 style="font-size:28px">${new_?"Tell us about your land":"Edit plot"}</h2><p class="mute">${new_?"This helps PlotTag give advice for your soil, weather and crop.":""}</p>
 <form class="f" id="pff">${fld("pn","Plot name",`<input id="pn" required value="${esc(p.name)}" placeholder="Lower field">`)}
 ${fld("pc","What do you want to plant?",`<select id="pc">${opts(CROPS.concat("Other"),p.crop||"Tomato")}</select>`)}
 ${fld("pa","Size (square metres)",`<input id="pa" type="number" min="1" step="any" required value="${p.area_m2??""}">`)}
 ${fld("pg","Main goal",`<select id="pg">${opts(["Sell at market","Home use","Both"],p.goal)}</select>`)}
 <div class="full"><label>Where is it? Stand in the field and tap the button, or type coordinates.</label><div class="row"><input id="pla" type="number" step="any" placeholder="Latitude" required value="${p.lat??""}" style="flex:1"><input id="pln" type="number" step="any" placeholder="Longitude" required value="${p.lng??""}" style="flex:1"><button type="button" class="btn sm" id="pgps">Use my location</button></div></div>
 ${fld("pt","Soil type",`<select id="pt">${opts(["Not sure","Sandy","Sandy loam","Loam","Clay loam","Clay"],p.soil_type)}</select>`)}
 ${fld("ph","Soil pH (if you have a test)",`<input id="ph" type="number" step="0.1" min="3" max="10" value="${p.soil_ph??""}">`)}
 ${fld("pd","Does water drain away?",`<select id="pd">${opts([["Well","Yes, drains well"],["Moderate","Sometimes stays wet"],["Poor","No, it floods or stays soggy"]],p.drainage)}</select>`)}
 ${fld("pi","Water source",`<select id="pi">${opts([["Rain only","Rain only"],["Drip","Drip"],["Sprinkler","Sprinkler"],["Hand or furrow","Hand watering or furrow"]],p.irrigation)}</select>`)}
 ${fld("ps","Sunlight",`<select id="ps">${opts(["Full sun","Partial shade"],p.sun)}</select>`)}
 ${fld("pp","What grew here last season?",`<select id="pp">${opts(["None"].concat(CROPS,"Other"),p.prev_crop||"None")}</select>`)}
 ${new_?fld("pdt","Planting date (past or planned)",`<input id="pdt" type="date" value="${today()}">`):""}
 ${fld("pph","Photo of the actual field",`<input id="pph" type="file" accept="image/*"><span class="mute" style="font-size:12px">Take a photo or choose one from your gallery.</span>`,new_?"":"")}
 ${staff()?fld("pow","Assigned farmer",`<select id="pow"><option value="">Nobody yet</option>${opts(team.map(t=>[t.id,t.full_name||t.email]),p.owner_id||me.id)}</select>`,"full"):""}
 <div class="full row"><button class="btn">Save plot</button><button type="button" class="btn ghost" id="pcx">Cancel</button>${admin()&&!new_?`<button type="button" class="btn red" id="pdel" style="margin-left:auto">Delete plot</button>`:""}</div></form>`;
 f.showModal();$("#pcx").onclick=()=>f.close();
 $("#pgps").onclick=()=>navigator.geolocation?navigator.geolocation.getCurrentPosition(g=>{$("#pla").value=g.coords.latitude.toFixed(5);$("#pln").value=g.coords.longitude.toFixed(5)},()=>toast("Could not get location. Type the coordinates instead.")):toast("Location not supported");
 if($("#pdel"))$("#pdel").onclick=async()=>{if(!confirm("Delete this plot and all its records?"))return;const r=await sb.from("plots").delete().eq("id",pfEdit);if(r.error)return toast(r.error.message);f.close();sel=null;await pull();refresh()};
 $("#pff").onsubmit=savePlot}
$("#add").onclick=()=>openPlotForm();$("#pedit").onclick=()=>openPlotForm(P(sel));
function resize(file,max=1100){return new Promise((ok,no)=>{const im=new Image();im.onload=()=>{const s=Math.min(1,max/Math.max(im.width,im.height)),c=document.createElement("canvas");c.width=im.width*s;c.height=im.height*s;c.getContext("2d").drawImage(im,0,0,c.width,c.height);c.toBlob(b=>b?ok(b):no(new Error("bad image")),"image/jpeg",.82)};im.onerror=()=>no(new Error("bad image"));im.src=URL.createObjectURL(file)})}
async function savePlot(e){e.preventDefault();if(!net)return toast("Go online to save plot details");
 const old=pfEdit?P(pfEdit):null,id=pfEdit||crypto.randomUUID();let photo_url=old?.photo_url||null;const file=$("#pph").files[0];
 if(file){try{photo_url=await uploadMedia(file,"plot-photos",1100)}catch(x){toast(photoErr(x))}}
 const row={id,code:old?.code||"P"+(1000+Math.floor(Math.random()*9000)),name:$("#pn").value.trim(),crop:$("#pc").value,area_m2:+$("#pa").value,lat:+$("#pla").value,lng:+$("#pln").value,soil_type:$("#pt").value,soil_ph:$("#ph").value?+$("#ph").value:null,drainage:$("#pd").value,irrigation:$("#pi").value,sun:$("#ps").value,prev_crop:$("#pp").value,goal:$("#pg").value,photo_url,owner_id:staff()?($("#pow").value||null):me.id};
 const r=await sb.from("plots").upsert(row);if(r.error)return toast(r.error.message);
 if(!old&&$("#pdt").value){const d=$("#pdt").value;recs.unshift({id:crypto.randomUUID(),plot_id:id,type:"planting",status:d<=today()?"done":"planned",item:row.crop,qty:0,rec_date:d,safe_days:0,notes:"Added when the plot was created",created_by:me.id,sync:false})}
 $("#pf").close();sel=id;await pull();refresh();push().then(refresh)}

/* ---------- advice from soil, plot facts and live weather ---------- */
function advise(p,w){const k=KB[p.crop],a=[],add=(l,t)=>a.push([l,t]);
 if(!k){add("","No built-in guide for "+esc(p.crop)+" yet. Use the extension contacts and the reference links below.");return a}
 const pl=recs.filter(r=>r.plot_id===p.id&&r.type==="planting").sort((x,y)=>y.rec_date.localeCompare(x.rec_date))[0];
 if(pl){const d=Math.round((new Date(today())-new Date(pl.rec_date))/864e5);
  if(pl.status==="planned"||d<0)add("","Planting planned for "+pl.rec_date+".");
  else{const f=d/k.d[1],st=f<.2?"seedling stage":f<.55?"vegetative growth":f<.8?"flowering or bulking":"ripening";add("ok",`Day ${d} after planting: ${st}. Expect harvest between ${hvR(p.crop,pl.rec_date,"and")}.`)}}
 else add("","No planting recorded yet. Log one to get a harvest estimate.");
 const ph=+p.soil_ph;if(ph){if(ph<k.ph[0]-.3)add("bad",`Soil pH ${ph} is acidic for ${esc(p.crop)} (best ${k.ph[0]} to ${k.ph[1]}). Ask your extension officer about liming based on a soil test.`);else if(ph>k.ph[1]+.5)add("bad",`Soil pH ${ph} is high for ${esc(p.crop)} (best ${k.ph[0]} to ${k.ph[1]}). Add compost and avoid lime.`);else add("ok",`Soil pH ${ph} suits ${esc(p.crop)}.`)}
 else if(!recs.some(r=>r.plot_id===p.id&&r.type==="soil_test"))add("","No soil test on record. A test of pH and nutrients tells you what to add and saves money.");
 if(/Sandy/.test(p.soil_type||"")&&!/loam/i.test(p.soil_type))add("","Sandy soil drains fast and loses nutrients: water little and often, split fertiliser into smaller doses, and add compost.");
 if(p.soil_type==="Clay"||p.soil_type==="Clay loam")add("","Clay holds water: use raised beds and avoid working the soil when wet.");
 if(p.drainage==="Poor")add("bad","Poor drainage raises the risk of root rot and wilt. Use raised beds or ridges and dig drainage channels.");
 if(p.prev_crop&&KB[p.prev_crop]&&KB[p.prev_crop].f===k.f)add("bad",`${esc(p.prev_crop)} is in the same family as ${esc(p.crop)} (${k.f}). Repeating it builds up soil pests and disease. Rotate with a different family if you can.`);
 if(w){const D=w.days,min=Math.min(...D.map(d=>d.tmin)),max=Math.max(...D.map(d=>d.tmax)),rain=D.reduce((s,d)=>s+d.rain,0);
  if(min<=(k.tender?3:-2))add("bad",`Frost risk: lows near ${min}°C in the next 7 days. Cover plants at night.`);
  if(max>k.t[1]+5)add("bad",`Heat stress: highs up to ${max}°C, above the ideal ${k.t[0]} to ${k.t[1]}°C. Water in the morning and mulch.`);
  if(rain<k.w*.6&&p.irrigation==="Rain only")add("bad",`Only ${rain.toFixed(0)} mm of rain is forecast for 7 days and ${esc(p.crop)} needs about ${k.w} mm a week. Plan to water by hand.`);
  if(rain>60)add("bad",`Heavy rain forecast (${rain.toFixed(0)} mm). Hold fertiliser and spraying, and check drainage.`);
  if(w.cur.rh>=80&&w.cur.t>=12&&w.cur.t<=28)add("bad",`Warm and humid (${w.cur.rh}%): fungal diseases spread easily. Scout for ${esc(k.dis[0].split("|")[0])} and avoid overhead watering.`)}
 else add("","Live weather is unavailable offline. Advice will update when you reconnect.");
 recs.filter(r=>r.plot_id===p.id&&r.status==="done"&&r.type==="input"&&r.safe_days>0).forEach(r=>{const ok=addDays(r.rec_date,r.safe_days);if(ok>today())add("","Do not harvest before "+ok+" ("+esc(r.item)+").")});
 violations().filter(v=>v.h.plot_id===p.id).forEach(v=>add("bad",`Harvest on ${v.h.rec_date} was before the safe date ${v.ok} for ${esc(v.i.item)}.`));
 {const L=LC[p.crop];if(L&&L.n>=5&&L.avg_yield_m2&&p.area_m2)add("ok",`Local plots of ${esc(p.crop)} have averaged about ${Math.round(L.avg_yield_m2*p.area_m2)} kg for a plot this size (from ${L.n} harvests).`)}add("",esc(k.tip));return a}
function violations(){const v=[];recs.filter(r=>r.type==="harvest"&&r.status==="done").forEach(h=>recs.filter(i=>i.type==="input"&&i.status==="done"&&i.plot_id===h.plot_id&&i.safe_days>0&&h.rec_date>=i.rec_date).forEach(i=>{const ok=addDays(i.rec_date,i.safe_days);if(h.rec_date<ok)v.push({h,i,ok})}));return v}

async function detail(){const p=P(sel);if(!p)return;
 $("#dh").textContent=(p.name||p.code)+" · "+p.crop;$("#pedit").classList.toggle("hide",!admin());$("#pph2").classList.toggle("hide",!(p.owner_id===me.id||staff()));
 $("#chips").innerHTML=[p.code,Math.round(p.area_m2)+" m²",p.soil_type,p.soil_ph?"pH "+p.soil_ph:null,p.drainage&&"Drainage: "+p.drainage,p.irrigation,p.sun,p.goal,M(p.owner_id)?.full_name].filter(Boolean).map(x=>`<span>${esc(x)}</span>`).join("");
 $("#adv").innerHTML=advise(p,null).map(x=>`<div class="note ${x[0]}">${x[1]}</div>`).join("");
 jform(p);jlist(p);gs=gs||growScene($("#c1"));gs.set(p,growState(p),wxNow);growUI(p);$("#wxl").textContent="Loading weather for this plot…";
 const w=await wxFor(p.lat,p.lng);if(sel!==p.id)return;
 wxNow=w;gs.set(p,growState(p),w);$("#wxl").textContent=w?`Now at this plot: ${w.cur.t}°C, humidity ${w.cur.rh}%, wind ${w.cur.wind} km/h, cloud ${w.cur.cloud}%${w.cur.rain>0?", raining":""}. Rain next 7 days: ${w.days.reduce((s,d)=>s+d.rain,0).toFixed(0)} mm.`:"Weather unavailable offline.";
 $("#adv").innerHTML=advise(p,w).map(x=>`<div class="note ${x[0]}">${x[1]}</div>`).join("");loadRef(p)}
function jform(p){$("#jform").innerHTML=`<h3>Log or plan work</h3><form class="f" id="jf">
 ${fld("jt","What",`<select id="jt">${opts(Object.entries(TL))}</select>`)}${fld("js","Status",`<select id="js">${opts([["done","Done"],["planned","Planned"]])}</select>`)}
 ${fld("ji","Details (product, problem, crop)",`<input id="ji" required list="plist">`,"full")}${fld("jq","Amount (kg, L, mm or count)",`<input id="jq" type="number" min="0" step="any">`)}${fld("jd","Date",`<input id="jd" type="date" value="${today()}">`)}
 <div id="jpw" class="full hide"><label for="jp">Days before harvest is safe</label><input id="jp" type="number" min="0" value="7"></div>${fld("jn","Notes",`<input id="jn">`,"full")}
 <div class="full"><button class="btn">Save</button></div></form><datalist id="plist">${Object.keys(LP).map(k=>`<option value="${esc(k)}">`).join("")}</datalist>`;
 $("#jt").onchange=()=>{const v=$("#jt").value;$("#jpw").classList.toggle("hide",v!=="input");document.querySelector('label[for="jq"]').textContent=v==="germination"?"% of seeds that came up (0 if none)":"Amount (kg, L, mm or count)"};$("#ji").onchange=()=>{const m=LP[$("#ji").value.trim().toLowerCase()];if(m&&$("#jt").value==="input"&&$("#jp")){$("#jp").value=Math.ceil(m.p75);toast(`Safe days set to ${Math.ceil(m.p75)} from ${m.n} similar records. Always check the product label.`)}};
 $("#jf").onsubmit=e=>{e.preventDefault();const t=$("#jt").value;recs.unshift({id:crypto.randomUUID(),plot_id:p.id,type:t,status:$("#js").value,item:$("#ji").value.trim(),qty:+($("#jq").value||0),rec_date:$("#jd").value,safe_days:t==="input"?+$("#jp").value:0,notes:$("#jn").value.trim(),created_by:me.id,sync:false});
  cache();toast(net?"Saved. Syncing…":"Saved on this device. Will sync later.");if(!net)regSync();refresh();if(net)push().then(refresh)}}
function jlist(p){const R=recs.filter(r=>r.plot_id===p.id),up=R.filter(r=>r.status==="planned").sort((a,b)=>a.rec_date.localeCompare(b.rec_date)),dn=R.filter(r=>r.status==="done").sort((a,b)=>b.rec_date.localeCompare(a.rec_date)).slice(0,8);
 $("#jlist").innerHTML=`<p class="mute" style="margin:0">Coming up</p>`+(up.map(taskRow).join("")||`<p class="mute">Nothing planned.</p>`)
  +`<p class="mute" style="margin:14px 0 4px">Done</p>`+(dn.map(r=>`<div class="note ok">${r.rec_date}: ${TL[r.type]||esc(r.type)} – ${esc(r.item)}${r.qty?" ("+r.qty+")":""}${r.sync?"":" · waiting"}</div>`).join("")||`<p class="mute">Nothing logged yet.</p>`);bindDone($("#jlist"))}
async function loadRef(p){const k=KB[p.crop],el=$("#ref");if(!k){el.innerHTML="";return}
 const dom=["fao.org","plantwiseplusknowledgebank.org","ipm.ucanr.edu"],g=d=>`https://www.google.com/search?q=${encodeURIComponent(p.crop+" pest disease management site:"+d)}`;
 el.innerHTML=`<h3>Know your crop: ${esc(p.crop)}</h3><div class="ref"><div id="rimg"></div><div><p id="rtxt" class="mute"></p><p class="row"><span class="mute">Trusted references:</span>${dom.map(d=>`<a class="btn sm ghost" target="_blank" rel="noopener" href="${g(d)}">${d.split(".")[0]==="ipm"?"UC IPM":d.split(".")[0]==="plantwiseplusknowledgebank"?"Plantwise":"FAO"}</a>`).join("")}</p></div></div>
 <h3 style="margin-top:14px">Watch for these (real photos)</h3><div class="gal" id="gal"></div>`;
 const c=await wiki(k.wk||p.crop);if(sel!==p.id)return;if(c.img)$("#rimg").innerHTML=`<img src="${esc(c.img)}" alt="${esc(p.crop)}">`;$("#rtxt").textContent=(c.txt||"").slice(0,420)+(c.url?"…":"");
 const items=k.pests.concat(k.dis).slice(0,8);const out=await Promise.all(items.map(async s=>{const[l,t]=s.split("|");return{l,w:await wiki(t||l)}}));if(sel!==p.id)return;
 $("#gal").innerHTML=out.filter(o=>o.w.img).map(o=>`<figure><img loading="lazy" src="${esc(o.w.img)}" alt="${esc(o.l)}"><figcaption>${esc(o.l)}</figcaption></figure>`).join("")||`<p class="mute">Photos need an internet connection.</p>`}

/* ---------- dashboard ---------- */
function dash(){const H=recs.filter(r=>r.type==="harvest"&&r.status==="done"),V=violations(),tot=H.reduce((a,r)=>a+Number(r.qty),0);
 $("#dlead").textContent=me.role==="farmer"?"Your plots only.":me.role==="officer"?"Every farmer in your space. You can add records and review compliance.":"Every farmer in your space. You have full control as admin.";
 $("#kpis").innerHTML=[[plots.length,"plots"],[recs.length,"records"],[tot+" kg","harvested"],[recs.filter(r=>r.status==="planned").length,"planned jobs"],[V.length,"safety flags"]].map(k=>`<div class="card kpi"><b>${k[0]}</b><span>${k[1]}</span></div>`).join("");
 const by={};H.forEach(r=>by[r.item]=(by[r.item]||0)+Number(r.qty));const mx=Math.max(1,...Object.values(by));
 $("#bars").innerHTML=Object.keys(by).length?Object.entries(by).map(([k,v])=>`<div class="hb"><span>${esc(k)}</span><div><i style="width:${v/mx*100}%"></i></div><b>${v}</b></div>`).join(""):"<p class='mute'>No harvests yet.</p>";
 $("#comp").innerHTML=(V.length?V.map(v=>`<div class="note bad">${esc(P(v.h.plot_id)?.code)}: harvested ${v.h.rec_date}, safe from ${v.ok} (${esc(v.i.item)}).</div>`).join(""):`<div class="note ok">No harvests inside a withholding period.</div>`)+`<div class="note ok">${H.length} harvests traceable to a plot tag.</div>`;
 $("#tbl").innerHTML="<tr><th>Date</th><th>Plot</th><th>Type</th><th>Item</th><th>Qty</th><th>Status</th><th>Sync</th>"+(admin()?"<th></th>":"")+"</tr>"+recs.slice().sort((a,b)=>b.rec_date.localeCompare(a.rec_date)).map(r=>`<tr><td>${r.rec_date}</td><td>${esc(P(r.plot_id)?.code)}</td><td>${TL[r.type]}</td><td>${esc(r.item)}</td><td>${r.qty}</td><td>${r.status}</td><td>${r.sync?"Synced":"Waiting"}</td>${admin()?`<td><button class="btn sm ghost" data-d="${r.id}">Delete</button></td>`:""}</tr>`).join("");
 document.querySelectorAll("[data-d]").forEach(b=>b.onclick=async()=>{if(!net)return toast("Go online to delete");const r=await sb.from("records").delete().eq("id",b.dataset.d);if(r.error)return toast(r.error.message);recs=recs.filter(x=>x.id!==b.dataset.d);cache();dash()})}
$("#csv").onclick=()=>{const f=v=>{v=String(v??"");if(/^[=+\-@]/.test(v))v="'"+v;return'"'+v.replace(/"/g,'""')+'"'};
 const csv=["date,plot,type,status,item,qty,safe_days,notes"].concat(recs.map(r=>[r.rec_date,P(r.plot_id)?.code,r.type,r.status,r.item,r.qty,r.safe_days,r.notes].map(f).join(","))).join("\n");
 saveFile("plottag-records.csv",new Blob([csv],{type:"text/csv"}))};
$("#pdf").onclick=()=>window.print();

/* ---------- extension help ---------- */
const digits=s=>String(s||"").replace(/[^\d]/g,"");
function ext(){const card=(n,s,ph,extra)=>`<div class="card"><b>${esc(n)}</b><div class="mute">${esc(s||"")}</div><p class="row" style="margin:10px 0 0"><a class="btn sm" href="tel:${esc(ph)}">Call ${esc(ph)}</a><a class="btn sm ghost" target="_blank" rel="noopener" href="https://wa.me/${digits(ph)}">WhatsApp</a>${extra||""}</p></div>`;
 $("#v-ext").innerHTML=`<h2>Extension help</h2><p class="lead">For rare or serious problems, speak to a professional before you spray or replant. Describe the crop, the symptoms and when they started. Send a photo on WhatsApp if you can.</p>
 <h3>Extension officers in your space</h3><div class="two">${officers.map(o=>card(o.full_name,o.role==="admin"?"Admin":"Extension officer",o.phone)).join("")||`<p class="mute">No officers have added a phone number yet.</p>`}</div>
 <h3 style="margin-top:20px">Other specialists and offices</h3><div class="two">${contacts.map(c=>card(c.name,[c.specialty,c.area].filter(Boolean).join(" · "),c.phone,admin()?`<button class="btn sm red" data-x="${c.id}">Remove</button>`:"")).join("")||`<p class="mute">Your admin can add local extension offices, vets, input suppliers and other specialists here.</p>`}</div>
 ${gcontacts.length?`<h3 style="margin-top:20px">Help lines from PlotTag</h3><div class="two">${gcontacts.map(c=>card(c.name,[c.specialty,c.area].filter(Boolean).join(" · "),c.phone)).join("")}</div>`:""}${admin()?`<form class="card f" id="xf" style="margin-top:16px"><h3 class="full">Add a contact</h3>${fld("xn","Name or office",`<input id="xn" required>`)}${fld("xs","Speciality (e.g. crop diseases)",`<input id="xs">`)}${fld("xp","Phone with country code",`<input id="xp" type="tel" required placeholder="+268 ...">`)}${fld("xa","Area covered",`<input id="xa">`)}<div class="full"><button class="btn">Add contact</button></div></form>`:""}`;
 if(admin()){$("#xf").onsubmit=async e=>{e.preventDefault();const r=await sb.from("extension_contacts").insert({name:$("#xn").value,specialty:$("#xs").value,phone:$("#xp").value,area:$("#xa").value});if(r.error)return toast(r.error.message);await pull();ext()};
  document.querySelectorAll("[data-x]").forEach(b=>b.onclick=async()=>{const r=await sb.from("extension_contacts").delete().eq("id",b.dataset.x);if(r.error)return toast(r.error.message);await pull();ext()})}}

/* ---------- team (admin control) ---------- */
function teamV(){const n=id=>plots.filter(p=>p.owner_id===id).length;
 $("#v-team").innerHTML=`<h2>Team</h2><p class="lead">${admin()?"You have full control: invite people, set roles, assign plots, edit or delete anything.":"Everyone in this space. Only admins can change roles."}</p>
 ${admin()?`<div class="card" style="margin-bottom:16px"><h3>Invite people</h3><p class="mute">Share this code. Anyone who signs up and enters it joins as a farmer. You can promote them below.</p><span class="code" id="jc">${esc(org.join_code)}</span>
 <p class="row"><button class="btn sm" id="cc">Copy code</button><button class="btn sm ghost" id="nc">Make a new code</button></p>
 <div class="row" style="margin-top:8px"><input id="orn" value="${esc(org.name)}" style="max-width:280px"><button class="btn sm ghost" id="orb">Rename space</button></div></div>`:""}
 <div class="card"><div class="tbl"><table><tr><th>Name</th><th>Email</th><th>Phone</th><th>Role</th><th>Plots</th>${admin()?"<th></th>":""}</tr>
 ${team.map(t=>`<tr><td>${esc(t.full_name)}</td><td>${esc(t.email)}</td><td>${esc(t.phone||"")}</td><td>${admin()&&t.id!==me.id?`<select data-r="${t.id}" style="width:auto">${opts(["farmer","officer","admin"],t.role)}</select>`:esc(t.role)}</td><td>${n(t.id)}</td>${admin()?`<td>${t.id!==me.id?`<button class="btn sm ghost" data-pw="${t.id}">Set password</button> <button class="btn sm ghost" data-em="${esc(t.email)}">Email link</button> <button class="btn sm red" data-rm="${t.id}">Remove</button>`:""}</td>`:""}</tr>`).join("")}</table></div></div>`;
 if(!admin())return;
 $("#cc").onclick=()=>{navigator.clipboard?.writeText(org.join_code);toast("Code copied")};
 $("#nc").onclick=async()=>{const r=await sb.rpc("new_join_code");if(r.error)return toast(r.error.message);org.join_code=r.data;cache();teamV()};
 $("#orb").onclick=async()=>{const r=await sb.from("organizations").update({name:$("#orn").value}).eq("id",org.id);if(r.error)return toast(r.error.message);org.name=$("#orn").value;gate("app");toast("Renamed")};
 document.querySelectorAll("[data-r]").forEach(s=>s.onchange=async()=>{const r=await sb.from("profiles").update({role:s.value}).eq("id",s.dataset.r);if(r.error)return toast(r.error.message);await pull();teamV();toast("Role updated")});
 document.querySelectorAll("[data-rm]").forEach(b=>b.onclick=async()=>{if(!confirm("Remove this person? Their plots become unassigned."))return;const r=await sb.rpc("remove_member",{uid:b.dataset.rm});if(r.error)return toast(r.error.message);await pull();refresh();teamV()});bindPw()}

/* ---------- tag scanning ---------- */
let stream=null;const dlg=$("#dlg");dlg.addEventListener("close",()=>{if(stream){stream.getTracks().forEach(t=>t.stop());stream=null}});
$("#scan").onclick=async()=>{dlg.showModal();$("#vh").textContent="Point the camera at the tag on the stake.";
 try{stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:"environment"}});const v=$("#vid");v.srcObject=stream;await v.play();const read=await qrReader();if(!dlg.open){closeDlg();return}
 (async function loop(){if(!stream)return;try{const raw=await read(v);if(raw){closeDlg();openScanned(raw);return}}catch(e){}setTimeout(loop,300)})()}
 catch(e){$("#vh").textContent="Camera not available. Type the code instead."}};
function closeDlg(){if(stream){stream.getTracks().forEach(t=>t.stop());stream=null}dlg.close()}
$("#mx").onclick=closeDlg;$("#mg").onclick=()=>{const c=$("#mc").value;closeDlg();if(c)openScanned(c)};

/* ================= v3 additions ================= */
let gcontacts=[],notices=[],tickets=[];var wxAnim=0;
async function extra(){const k="plottag.x."+me.id;
 if(net&&sb){try{const [g,n,t]=await Promise.all([sb.from("global_contacts").select("*").order("name"),sb.from("notices").select("*").order("created_at",{ascending:false}).limit(30),sb.from("tickets").select("*").order("created_at",{ascending:false}).limit(150)]);
  if(!g.error)gcontacts=g.data;if(!n.error)notices=n.data;if(!t.error)tickets=t.data;ls(k,{gcontacts,notices,tickets});notesBadge();return}catch(e){}}
 extraCached()}
function extraCached(){const c=lg("plottag.x."+me.id);if(c){gcontacts=c.gcontacts||[];notices=c.notices||[];tickets=c.tickets||[]}notesBadge()}

/* ---- drawer ---- */
function openDrawer(){const d=$("#drawer");d.classList.add("open");d.removeAttribute("inert");$("#scrim").classList.add("on");$("#menu").setAttribute("aria-expanded","true");updateWx();$("#dclose").focus()}
function closeDrawer(){if(document.body.classList.contains("app")&&matchMedia("(min-width:1100px)").matches)return;const d=$("#drawer");d.classList.remove("open");d.setAttribute("inert","");$("#scrim").classList.remove("on");$("#menu").setAttribute("aria-expanded","false");cancelAnimationFrame($("#cw")._raf)}
function sideSync(){const d=$("#drawer");if(document.body.classList.contains("app")&&matchMedia("(min-width:1100px)").matches){d.removeAttribute("inert");updateWx()}else if(!d.classList.contains("open"))d.setAttribute("inert","")}
matchMedia("(min-width:1100px)").addEventListener("change",sideSync);
$("#menu").onclick=openDrawer;$("#dclose").onclick=closeDrawer;$("#scrim").onclick=closeDrawer;addEventListener("keydown",e=>{if(e.key==="Escape")closeDrawer()});
$("#drawer").addEventListener("click",e=>{if(e.target.closest("#dact button,#out"))closeDrawer()});
$("#out2").onclick=()=>sb.auth.signOut();$("#fab").onclick=()=>{$("#help").showModal();helpMenu()};

/* ---- live weather animation (drawn in code from the real weather code) ---- */
function wxText(c){const m={0:"Clear sky",1:"Mostly clear",2:"Partly cloudy",3:"Overcast",45:"Fog",48:"Fog",51:"Light drizzle",53:"Drizzle",55:"Heavy drizzle",61:"Light rain",63:"Rain",65:"Heavy rain",71:"Light snow",73:"Snow",75:"Heavy snow",80:"Rain showers",81:"Rain showers",82:"Violent showers",95:"Thunderstorm",96:"Thunderstorm with hail",99:"Thunderstorm with hail"};return m[c]||"Weather"}
function drawWeather(cv,code,day,wind){cancelAnimationFrame(cv._raf);const x=cv.getContext("2d"),W=cv.width,H=cv.height,rm=matchMedia("(prefers-reduced-motion:reduce)").matches;
 const rain=[51,53,55,61,63,65,80,81,82,95,96,99].includes(code),snow=[71,73,75,77,85,86].includes(code),fog=code===45||code===48,thun=code>=95,heavy=[55,65,82,95,96,99].includes(code),
 nc=code===0?0:code===1?1:code===2?3:5,dark=rain||thun||code===3,slant=Math.max(-6,Math.min(6,(wind||0)/4));
 const drops=Array.from({length:rain?(heavy?140:70):snow?80:0},()=>({x:Math.random()*W,y:Math.random()*H,v:rain?9+Math.random()*7:1+Math.random()*2}));
 const cl=Array.from({length:nc},(_,i)=>({x:Math.random()*W,y:40+i*30+Math.random()*50,s:1+Math.random()*.9,v:.3+Math.random()*.4}));
 const stars=Array.from({length:day?0:50},()=>({x:Math.random()*W,y:Math.random()*H*.6,r:Math.random()*2+.5}));let t=0,flash=0;
 function cloud(c){x.fillStyle=dark?"rgba(115,125,140,.95)":day?"rgba(255,255,255,.95)":"rgba(170,180,200,.8)";x.beginPath();[[0,0,26],[24,-10,30],[54,0,24],[26,8,26]].forEach(([a,b,r])=>{x.moveTo(c.x+a*c.s+r*c.s,c.y+b*c.s);x.arc(c.x+a*c.s,c.y+b*c.s,r*c.s,0,7)});x.fill()}
 function frame(){t++;const g=x.createLinearGradient(0,0,0,H);
  if(day){g.addColorStop(0,dark?"#6b7684":"#3f86d6");g.addColorStop(1,dark?"#9aa5b1":"#9ccbf3")}else{g.addColorStop(0,"#070d1f");g.addColorStop(1,dark?"#2b3445":"#1d2a4a")}
  x.fillStyle=g;x.fillRect(0,0,W,H);stars.forEach(s=>{x.fillStyle="rgba(255,255,255,"+(.5+.5*Math.sin(t/20+s.x)).toFixed(2)+")";x.fillRect(s.x,s.y,s.r,s.r)});
  if(!dark&&code<=2){if(day){x.save();x.translate(W*.78,H*.3);x.rotate(t/200);x.strokeStyle="rgba(255,214,90,.8)";x.lineWidth=5;for(let i=0;i<12;i++){x.rotate(Math.PI/6);x.beginPath();x.moveTo(52,0);x.lineTo(80,0);x.stroke()}x.fillStyle="#ffd54a";x.beginPath();x.arc(0,0,42,0,7);x.fill();x.restore()}else{x.fillStyle="#f3f0d8";x.beginPath();x.arc(W*.78,H*.3,36,0,7);x.fill();x.fillStyle="#070d1f";x.beginPath();x.arc(W*.78+16,H*.3-8,31,0,7);x.fill()}}
  cl.forEach(c=>{c.x+=c.v+Math.abs(slant)/10;if(c.x>W+100)c.x=-140;cloud(c)});
  if(fog)for(let i=0;i<4;i++){x.fillStyle="rgba(220,225,230,.3)";x.fillRect(((t*.5+i*130)%(W+300))-300,H*.3+i*45,340,34)}
  x.strokeStyle="rgba(190,215,255,.85)";x.lineWidth=2;x.fillStyle="#fff";
  drops.forEach(d=>{if(rain){x.beginPath();x.moveTo(d.x,d.y);x.lineTo(d.x+slant,d.y+16);x.stroke();d.x+=slant*.7;d.y+=d.v}else{x.beginPath();x.arc(d.x,d.y,2.5,0,7);x.fill();d.x+=Math.sin(t/30+d.y)*.6;d.y+=d.v}if(d.y>H){d.y=-10;d.x=Math.random()*W}});
  if(thun){if(!flash&&Math.random()<.012)flash=8;if(flash){x.fillStyle="rgba(255,255,255,"+(flash/12).toFixed(2)+")";x.fillRect(0,0,W,H);flash--}}
  if(!rm)cv._raf=requestAnimationFrame(frame)}
 frame()}
const userLoc=()=>lg("plottag.loc")||(P(sel)&&P(sel).lat!=null?{lat:P(sel).lat,lng:P(sel).lng}:null)||(plots[0]&&plots[0].lat!=null?{lat:plots[0].lat,lng:plots[0].lng}:null);
async function placeName(l){const k="plottag.pl"+l.lat.toFixed(2)+","+l.lng.toFixed(2),c=lg(k);if(c)return c;try{const r=await fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${l.lat}&longitude=${l.lng}&localityLanguage=en`),d=await r.json(),n=[d.city||d.locality,d.principalSubdivision,d.countryName].filter(Boolean).join(", ");ls(k,n);return n}catch(e){return""}}
async function updateWx(){const l=userLoc(),el=$("#dwt"),cv=$("#cw");if(!l){drawWeather(cv,3,true,0);return}
 const w=await wxFor(l.lat,l.lng);if(!w){el.textContent="Weather unavailable offline.";return}
 drawWeather(cv,w.cur.code??(w.cur.rain>0?63:w.cur.cloud>70?3:w.cur.cloud>30?2:0),w.cur.day!==0,w.cur.wind);
 const nm=await placeName(l);el.innerHTML=`<b>${esc(nm||l.lat.toFixed(2)+", "+l.lng.toFixed(2))}</b><br>${w.cur.t}°C · ${wxText(w.cur.code)} · humidity ${w.cur.rh}% · wind ${w.cur.wind} km/h<br><span class="mute">Next 3 days: ${w.days.slice(0,3).map(d=>d.tmin+"–"+d.tmax+"°C, "+d.rain.toFixed(0)+" mm").join(" · ")}</span>`}
$("#dloc").onclick=()=>navigator.geolocation?navigator.geolocation.getCurrentPosition(g=>{ls("plottag.loc",{lat:+g.coords.latitude.toFixed(4),lng:+g.coords.longitude.toFixed(4)});updateWx();if(!$("#v-home").classList.contains("hide"))homeV()},()=>toast("Could not get your location")):toast("Location not supported");

/* ---- visitor mode (read-only, via QR) ---- */
function openScanned(raw){let pid=null,code=raw;try{const u=new URL(raw);pid=u.searchParams.get("p");code=u.searchParams.get("plot")||raw}catch(e){}
 if(!pid&&/^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(String(raw).trim()))pid=String(raw).trim();
 if(pid){const mine=plots.find(p=>p.id===pid);if(me&&mine){pick(mine.id);return}openVisitor(pid);return}
 if(me)openCode(code);else toast("Scan a PlotTag QR code")}
async function openVisitor(pid){if(!sb)return toast("Add Supabase keys first");const r=await sb.rpc("public_plot",{pid});if(r.error||!r.data){if(!me)gate("visit");$("#vbody").innerHTML=`<div class="note bad">${r.error?esc(r.error.message):"That plot was not found."}</div>`;return}
 const h=visitHtml(r.data);if(me){$("#vdb").innerHTML=h;$("#vdlg").showModal()}else{gate("visit");$("#vbody").innerHTML=h}}
function visitHtml(d){let sat="";
 return `<div class="two"><div class="card"><h2 style="font-size:28px">${esc(d.name||d.code)} · ${esc(d.crop)}</h2><p class="mute">${esc(d.org_name||"")}${d.owner_name?" · Farmer: "+esc(d.owner_name):""} · Tag ${esc(d.code)}</p><img src="${esc(d.photo_url||"img/field-1.jpg")}" alt="Field photo" style="width:100%;border-radius:14px">${sat}
 <div class="chips">${[Math.round(d.area_m2||0)+" m²",d.soil_type,d.drainage&&"Drainage: "+d.drainage,d.irrigation,d.goal].filter(Boolean).map(x=>`<span>${esc(x)}</span>`).join("")}</div></div>
 <div class="card"><h3>Farm journal</h3>${(d.records||[]).map(r=>`<div class="note ok">${esc(r.rec_date)}: ${esc(TL[r.type]||r.type)} – ${esc(r.item)}${r.qty?" ("+r.qty+")":""}</div>`).join("")||`<p class="mute">No records yet.</p>`}<p class="mute">Read-only visitor view. The location is approximate.</p></div></div>`}
$("#vbtn").onclick=()=>{gate("visit");$("#vbody").innerHTML=`<div class="card"><p>Tap <b>Scan a plot QR</b> and point your camera at a PlotTag stake. You will see the plot’s details. Nothing can be edited in visitor mode.</p></div>`};
$("#vback").onclick=()=>{history.replaceState(null,"",location.pathname);gate("auth")};$("#vscan").onclick=()=>$("#scan").click();$("#vdx").onclick=()=>$("#vdlg").close();

/* ---- QR tag ---- */
function qrDraw(p,cv0){const url=SITE+"?p="+p.id;if(!window.qrcode){need("lib/qrcode.js","qrcode").then(()=>qrDraw(p,cv0)).catch(e=>toast(e.message));return url}const q=qrcode(0,"M");q.addData(url);q.make();const n=q.getModuleCount(),m=10,pad=4,S=(n+pad*2)*m,cv=cv0||$("#qrc");cv.width=S;cv.height=S+90;const x=cv.getContext("2d");x.fillStyle="#fff";x.fillRect(0,0,cv.width,cv.height);x.fillStyle="#000";
 for(let r=0;r<n;r++)for(let c=0;c<n;c++)if(q.isDark(r,c))x.fillRect((c+pad)*m,(r+pad)*m,m,m);
 x.fillStyle="#111";x.textAlign="center";x.font="bold 30px sans-serif";x.fillText(p.name||p.code,S/2,S+8,S-20);x.font="22px sans-serif";x.fillText((org?org.name+" · ":"")+p.code,S/2,S+44,S-20);x.font="16px sans-serif";x.fillStyle="#555";x.fillText("Scan with PlotTag",S/2,S+72);return url}
$("#qrb").onclick=()=>{const p=P(sel);if(!p)return;const u=qrDraw(p);$("#qrt").textContent="QR tag for "+(p.name||p.code);$("#qru").textContent=u;$("#qrd").showModal()};
$("#qrdl").onclick=()=>{saveFile("plottag-"+P(sel).code+".png",$("#qrc").toDataURL("image/png"))};
$("#qrx").onclick=()=>$("#qrd").close();
$("#qrpr").onclick=()=>{const w=window.open("");if(!w)return toast("Allow pop-ups to print");w.document.write(`<img src="${$("#qrc").toDataURL()}" style="max-width:100%">`);w.document.close();w.setTimeout(()=>w.print(),400)};

/* ---- notices ---- */
const seen=()=>+(lg("plottag.seen")||0);
function notesBadge(){const n=notices.filter(x=>new Date(x.created_at).getTime()>seen()).length,b=$("#nb");b.textContent=n;b.classList.toggle("hide",!n)}
function notesV(){ls("plottag.seen",Date.now());notesBadge();const can=staff()||me.platform;
 $("#v-notes").innerHTML=`<h2>Notices</h2><p class="lead">News and alerts from your admin and from PlotTag.</p>${notices.map(n=>`<div class="card" style="margin-bottom:10px"><b>${esc(n.title)}</b> <span class="mute">${n.org_id?"Your space":"PlotTag"} · ${new Date(n.created_at).toLocaleDateString()}</span><p style="margin:6px 0 0;white-space:pre-wrap">${esc(n.body)}</p>${can&&(n.org_id?(admin()||n.created_by===me.id):me.platform)?`<button class="btn sm red" data-nd="${n.id}" style="margin-top:8px">Delete</button>`:""}</div>`).join("")||`<p class="mute">No notices.</p>`}
 ${can?`<form class="card f" id="nf"><h3 class="full">Post a notice</h3>${fld("nt","Title",`<input id="nt" required>`,"full")}${fld("nm2","Message",`<input id="nm2" required>`,"full")}${me.platform&&me.org_id?fld("nw","Send to",`<select id="nw"><option value="all">Everyone using PlotTag</option><option value="org">My space only</option></select>`):""}<div class="full"><button class="btn">Post</button></div></form>`:""}`;
 if(can){$("#nf").onsubmit=async e=>{e.preventDefault();const all=me.platform&&(!$("#nw")||$("#nw").value==="all");const r=await sb.from("notices").insert({title:$("#nt").value,body:$("#nm2").value,org_id:all?null:me.org_id});if(r.error)return toast(r.error.message);await extra();notesV()};
  document.querySelectorAll("[data-nd]").forEach(b=>b.onclick=async()=>{const r=await sb.from("notices").delete().eq("id",b.dataset.nd);if(r.error)return toast(r.error.message);await extra();notesV()})}}

/* ---- help and assistant: written options, then AI, then a person ---- */
const FAQ=[
["App","How do I add a plot?","Open the menu (☰) and tap “+ Add plot”. Enter your soil, location and crop, and add a photo of the field. Tap “Use my location” while standing in the field to fill in the coordinates."],
["App","How do I print or share a plot’s QR tag?","Open the plot and tap “QR tag”. Download the picture, print it and fix it to the stake. Anyone who scans it can view the plot, but only admins can edit it."],
["App","Why do my records say “waiting”?","They are saved on your phone and upload when you have a signal. Open the menu and tap “Sync now” once you are back online."],
["App","How do I add farmers? (admin)","Open Menu, then Team, and share your invite code. When people sign up and enter it, they join your space. You can then promote them or assign plots to them."],
["App","How do I log or plan work?","Open a plot and use “Log or plan work”. Choose what you did, set Status to Done or Planned, and save. Planned jobs appear under Coming up with a Mark done button."],
["Crops","How often should I water?","Most vegetables need roughly 20 to 30 mm of water a week from rain and watering together. Water deeply and less often, early in the morning. Sandy soil needs smaller amounts more often; clay needs less."],
["Crops","What is a safe-harvest period?","It is the minimum number of days between spraying and harvesting, given on the product label. Log it when you record a spray and PlotTag will warn you before harvest."],
["Crops","My soil is acidic. What can I do?","A soil test tells you the pH. Many vegetables prefer about pH 6 to 7. Agricultural lime is often used on acidic soil, but the amount depends on the test, so ask your extension officer first."],
["Crops","How do I rotate crops?","Avoid planting the same plant family in the same bed two seasons in a row. Tomato, pepper and potato are all in one family. Follow them with beans or a leafy crop to rest the soil."]];
let chat=[],thr=null;
const hx=t=>`<div class="row" style="justify-content:space-between"><h3 style="margin:0">${t}</h3><button class="btn sm ghost" id="hx">Close</button></div>`;
const bindHx=()=>{$("#hx").onclick=()=>$("#help").close()};
function helpMenu(){thr=null;$("#help").innerHTML=hx("How can we help?")+`<p class="mute">Type your question or pick a topic. If that doesn’t help, our assistant steps in, and then a real person.</p><form class="row" id="hqf" style="margin:8px 0"><input id="hq" placeholder="Type your question…" style="flex:1"><button class="btn sm">Search</button></form><div id="hres"></div>`+[["App","About the app"],["Crops","About your crops"]].map(([g,l])=>`<p class="mute" style="margin:12px 0 2px"><b>${l}</b></p>`+FAQ.map((f,i)=>f[0]===g?`<button class="opt" data-q="${i}">${esc(f[1])}</button>`:"").join("")).join("")+`<button class="opt" id="hai">Something else: ask the assistant</button><button class="opt" id="hmy">My support requests</button>`;
 bindHx();document.querySelectorAll("[data-q]").forEach(b=>b.onclick=()=>helpAnswer(+b.dataset.q));$("#hai").onclick=()=>helpChat();$("#hmy").onclick=helpMine;$("#hqf").onsubmit=helpSearch}
function helpAnswer(i){const f=FAQ[i];$("#help").innerHTML=hx(esc(f[1]))+`<p>${esc(f[2])}</p><p class="mute">Did this help?</p><div class="row"><button class="btn sm" id="hy">Yes, thanks</button><button class="btn sm ghost" id="hn">No, ask the assistant</button><button class="btn sm ghost" id="hb">Back</button></div>`;
 bindHx();$("#hy").onclick=()=>{vote({id:"f"+i,src:"faq"},true);logHelp("faq_helped",f[1],"f"+i);$("#help").close();toast("Glad that helped")};$("#hn").onclick=()=>{vote({id:"f"+i,src:"faq"},false);logHelp("faq_failed",f[1],"f"+i);helpChat(f[1])};$("#hb").onclick=helpMenu}
const chatHtml=()=>chat.map(m=>`<div class="msg ${m.role==="user"?"me":"bot"}">${esc(m.content)}</div>`).join("");
function helpChat(seed){$("#help").innerHTML=hx("Assistant")+`<p class="mute">Ask about your crops or about using PlotTag. For serious problems you can talk to a person.</p><div class="chat" id="cl">${chatHtml()||`<div class="msg bot">Hi! What do you need help with?</div>`}</div><form class="row" id="cf"><input id="ci" placeholder="Type your question" style="flex:1" required><button class="btn">Send</button></form><div class="row" style="margin-top:10px"><button class="btn sm ghost" id="hh">Talk to a person</button><button class="btn sm ghost" id="hb">Back</button></div>`;
 bindHx();$("#hb").onclick=helpMenu;$("#hh").onclick=helpTicket;$("#cf").onsubmit=e=>{e.preventDefault();const t=$("#ci").value.trim();if(t)ask(t)};const cl=$("#cl");cl.scrollTop=cl.scrollHeight;if(seed&&!chat.length)ask(seed)}
function chatRefresh(wait){const cl=$("#cl");if(!cl)return;cl.innerHTML=chatHtml()+(wait?`<div class="msg bot">…</div>`:"");const last=chat[chat.length-1];
 if(!wait&&last&&last.human){cl.insertAdjacentHTML("beforeend",`<div class="note">This looks like it needs a person. <button class="btn sm" id="hh2">Talk to a person</button></div>`);$("#hh2").onclick=helpTicket}cl.scrollTop=cl.scrollHeight;if($("#ci"))$("#ci").value=""}
async function ask(t){chat.push({role:"user",content:t});chatRefresh(true);
 if(!net||!sb){chat.push({role:"assistant",content:"You are offline, so I can’t reach the assistant. Try again with a signal, or send this to a person."});return chatRefresh()}
 const p=P(sel),context=`Role: ${me.role}. ${p?`Selected plot: ${p.crop}, soil ${p.soil_type||"unknown"}, pH ${p.soil_ph||"unknown"}, drainage ${p.drainage||"unknown"}, water ${p.irrigation||"unknown"}, area ${p.area_m2} m2.`:""}`;
 let txt;try{const r=await sb.functions.invoke("assistant",{body:{messages:chat.map(m=>({role:m.role,content:m.content})),context,kb:kbSearch(t,3).map(d=>({q:d.q,a:d.a}))}});txt=r.data&&r.data.reply}catch(e){}
 if(!txt)txt="Sorry, the assistant isn’t available right now. You can send this to a person instead.";
 const human=/\[\[HUMAN\]\]/.test(txt);txt=txt.replace(/\[\[HUMAN\]\]/g,"").trim();chat.push({role:"assistant",content:txt,human});chatRefresh()}
function helpTicket(){$("#help").innerHTML=hx("Talk to a person")+`<p class="mute">Tell us what’s wrong. A person will pick this up and reply here. Your chat so far is included.</p><form class="f" id="tf">${fld("tc","What is it about?",`<select id="tc">${opts([["crop","A crop, soil or pest problem"],["app","A problem with the app"],["billing","Account or billing"]])}</select>`,"full")}${fld("ts","Short title",`<input id="ts" required>`,"full")}${fld("td","Describe it",`<input id="td" required>`,"full")}<div class="full row"><button class="btn">Send to a person</button><button type="button" class="btn ghost" id="hb">Back</button></div></form>`;
 bindHx();$("#hb").onclick=helpMenu;
 $("#tf").onsubmit=async e=>{e.preventDefault();if(!net)return toast("You need a connection to send this");const cat=$("#tc").value,route=cat==="crop"&&me.org_id&&me.role==="farmer"?(org&&org.ext_org_id?"ext":officers.length?"org":"platform"):"platform",id=crypto.randomUUID();
  const t=await sb.from("tickets").insert({id,subject:$("#ts").value,category:cat,route,org_id:me.org_id||null});if(t.error)return toast(t.error.message);
  const ms=chat.map(m=>({ticket_id:id,sender_id:me.id,sender_role:m.role==="user"?"user":"bot",body:m.content})).concat([{ticket_id:id,sender_id:me.id,sender_role:"user",body:$("#td").value}]);
  await sb.from("ticket_messages").insert(ms);chat=[];await extra();toast("Sent. A person will reply here.");openThread(id)}}
function helpMine(){thr=null;const my=tickets.filter(t=>t.created_by===me.id);$("#help").innerHTML=hx("My support requests")+(my.map(t=>`<button class="opt" data-t="${t.id}"><b>${esc(t.subject)}</b><br><span class="mute">${t.status} · ${t.route==="platform"?"PlotTag support":"Extension team"} · ${new Date(t.created_at).toLocaleDateString()}</span></button>`).join("")||`<p class="mute">No requests yet.</p>`)+`<button class="btn sm ghost" id="hb">Back</button>`;
 bindHx();$("#hb").onclick=helpMenu;document.querySelectorAll("[data-t]").forEach(b=>b.onclick=()=>openThread(b.dataset.t))}
async function openThread(id){thr=id;if(!$("#help").open)$("#help").showModal();await drawThread()}
async function drawThread(){const t=tickets.find(x=>x.id===thr);if(!t){$("#help").close();view("inbox");return}
 const r=await sb.from("ticket_messages").select("*").eq("ticket_id",thr).order("created_at"),ms=r.data||[],mine=t.created_by===me.id,work=!mine&&(me.platform||me.agent||(staff()&&t.route!=="platform"));
 const lab=m=>m.sender_role==="user"?(m.sender_id===me.id?"You":"Farmer"):m.sender_role==="note"?"Internal note (staff only)":m.sender_role==="bot"?"Assistant":m.sender_role==="support"?"PlotTag support":"Extension team";
 $("#help").innerHTML=hx(esc(t.subject))+`<p class="mute">${t.status}${t.assigned_to?" · assigned":""} · ${t.route==="platform"?"PlotTag support":"Extension team"} · ${esc(t.category)}</p><div class="chat" id="cl">${ms.map(m=>`<div class="msg ${m.sender_role==="note"?"bot note-int":m.sender_id===me.id?"me":"bot"}"><small class="mute">${lab(m)}</small><br>${esc(m.body)}</div>`).join("")}</div>
 ${t.status!=="resolved"&&work?quickSel():""}${t.status!=="resolved"?`<form class="row" id="rf"><input id="ri" placeholder="Write a reply" style="flex:1" required><button class="btn">Send</button></form>`:`<p class="mute">This request is resolved.</p>`}
 <div class="row" style="margin-top:10px">${work&&t.status!=="resolved"?`${t.assigned_to===me.id?"":`<button class="btn sm" id="tk">Take this case</button>`}<button class="btn sm ghost" id="rs">Mark resolved</button>${t.route!=="platform"?`<button class="btn sm ghost" id="es">Escalate to PlotTag support</button>`:""}`:""}<button class="btn sm ghost" id="hb">Back</button></div>`;
 bindHx();$("#hb").onclick=()=>{if(mine)helpMine();else{$("#help").close();view(me.platform?"plat":"inbox")}};if($("#qr"))$("#qr").onchange=e=>{$("#ri").value=e.target.value;$("#ri").focus()};const cl=$("#cl");cl.scrollTop=cl.scrollHeight;
 if($("#rf"))$("#rf").onsubmit=async e=>{e.preventDefault();const x=await sb.from("ticket_messages").insert({ticket_id:thr,sender_id:me.id,sender_role:mine?"user":(me.platform||me.agent)?"support":"staff",body:$("#ri").value.trim()});if(x.error)return toast(x.error.message);drawThread()};
 const up=async p=>{const x=await sb.from("tickets").update({...p,updated_at:new Date().toISOString()}).eq("id",thr);if(x.error)return toast(x.error.message);await extra();drawThread()};
 if($("#tk"))$("#tk").onclick=()=>up({assigned_to:me.id,status:"assigned"});if($("#rs"))$("#rs").onclick=()=>up({status:"resolved"});if($("#es"))$("#es").onclick=()=>up({route:"platform",assigned_to:null,status:"open"})}
setInterval(()=>{if(me&&net&&!document.hidden&&thr&&$("#help").open&&$("#ri")&&!$("#ri").value){extra().then(drawThread)}},15000);
/* ================= v4 additions ================= */
/* ---- passwords ---- */
function openPw(){$("#pw1").value="";$("#pwd").showModal()}
$("#chpw").onclick=openPw;$("#pwx").onclick=()=>$("#pwd").close();
$("#pwf").onsubmit=async e=>{e.preventDefault();const r=await sb.auth.updateUser({password:$("#pw1").value});if(r.error)return toast(r.error.message);$("#pwd").close();toast("Password changed")};
$("#fpw").onclick=async()=>{const em=$("#ae").value.trim();if(!em)return toast("Type your email first, then tap Forgot password");if(needCap()&&!capTok)return toast("Please complete the check first, then tap Forgot password");const r=await sb.auth.resetPasswordForEmail(em,{redirectTo:SITE,...(needCap()?{captchaToken:capTok}:{})});capReset();toast(r.error?r.error.message:"If that email has an account, a reset link is on its way")};
function bindPw(){document.querySelectorAll("[data-pw]").forEach(b=>b.onclick=async()=>{const pw=prompt("Type a temporary password for this person (at least 8 characters). Tell them to change it after they sign in.");if(!pw)return;if(pw.length<8)return toast("Use at least 8 characters");
  const r=await sb.functions.invoke("admin-reset",{body:{uid:b.dataset.pw,password:pw}});if(r.error||(r.data&&r.data.error))return toast((r.data&&r.data.error)||r.error.message);toast("Password changed. Tell the person.")});
 document.querySelectorAll("[data-em]").forEach(b=>b.onclick=async()=>{const r=await sb.auth.resetPasswordForEmail(b.dataset.em,{redirectTo:SITE});toast(r.error?r.error.message:"Reset link emailed")})}

/* ---- QR: download all and print sheet ---- */
async function qrAll(){if(!plots.length)return toast("No plots yet");try{await Promise.all([need("lib/jszip.min.js","JSZip"),need("lib/qrcode.js","qrcode")])}catch(e){return toast(e.message)}const z=new JSZip(),cv=document.createElement("canvas");
 for(const p of plots){qrDraw(p,cv);const b=await new Promise(r=>cv.toBlob(r,"image/png"));z.file("plottag-"+p.code+"-"+String(p.name||"plot").replace(/[^\w-]+/g,"_")+".png",b)}
 if(await saveFile("plottag-qr-codes.zip",await z.generateAsync({type:"blob"})))toast(plots.length+" QR codes ready")}
async function qrSheet(){if(!plots.length)return toast("No plots yet");try{await need("lib/qrcode.js","qrcode")}catch(e){return toast(e.message)}const cv=document.createElement("canvas"),imgs=plots.map(p=>{qrDraw(p,cv);return cv.toDataURL("image/png")}),w=window.open("");if(!w)return toast("Allow pop-ups to print");
 w.document.write(`<title>PlotTag QR codes</title><body style="margin:10mm;font-family:sans-serif"><div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8mm">${imgs.map(i=>`<img src="${i}" style="width:100%;break-inside:avoid;border:1px dashed #999">`).join("")}</div>`);w.document.close();w.setTimeout(()=>w.print(),400)}
$("#qrall").onclick=qrAll;$("#qrsheet").onclick=qrSheet;

/* ---- alerts feed and push notifications ---- */
let notifs=[];
const b64u8=s=>{const p="=".repeat((4-s.length%4)%4),b=atob((s+p).replace(/-/g,"+").replace(/_/g,"/"));return Uint8Array.from(b,c=>c.charCodeAt(0))};
if(!NATIVE&&"serviceWorker" in navigator)later(()=>navigator.serviceWorker.register("sw.js").catch(()=>{})); // after the page is open, so it does not slow it down
async function alertsLoad(first){if(!net||!sb||!me)return;const r=await sb.from("notifications").select("*").order("created_at",{ascending:false}).limit(50);if(r.error)return;
 const old=new Set(notifs.map(n=>n.id));notifs=r.data;const fresh=notifs.filter(n=>!n.read_at&&!old.has(n.id));
 if(!first&&fresh.length){toast(fresh[0].title);if(document.hidden&&!pushOn())navigator.serviceWorker.ready.then(g=>g.showNotification(fresh[0].title,{body:fresh[0].body||"",icon:"icon-192.png"}))}
 const u=notifs.filter(n=>!n.read_at).length,b=$("#ab");b.textContent=u;b.classList.toggle("hide",!u)}
/* Check for alerts once a minute, only while the app is on screen, and not everyone at the same moment. */
let alertAt=0;const alertPoll=()=>{if(me&&net&&!document.hidden&&Date.now()-alertAt>25000){alertAt=Date.now();alertsLoad()}};
setTimeout(()=>setInterval(alertPoll,60000),Math.random()*30000);document.addEventListener("visibilitychange",alertPoll);
async function enablePush(){if(NATIVE){if(await nativeNotify()&&!$("#v-alerts").classList.contains("hide"))alertsV();return}
 if(!("Notification" in window)||!("serviceWorker" in navigator)||!("PushManager" in window))return toast("This browser can’t do push. On iPhone, add PlotTag to your Home Screen first.");
 if(VAPID_PUBLIC_KEY.includes("PASTE"))return toast("Push isn’t set up yet (VAPID key missing)");
 if(await Notification.requestPermission()!=="granted")return toast("Notifications were blocked in your browser settings");
 try{const reg=await navigator.serviceWorker.ready;let sub=await reg.pushManager.getSubscription();if(!sub)sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:b64u8(VAPID_PUBLIC_KEY)});
  const j=sub.toJSON(),r=await sb.from("push_subscriptions").upsert({endpoint:j.endpoint,p256dh:j.keys.p256dh,auth:j.keys.auth,user_id:me.id},{onConflict:"endpoint"});if(r.error)return toast(r.error.message);ls("plottag.push",1);toast("Push notifications are on");alertsV()}catch(e){toast("Could not turn on push: "+e.message)}}
function alertsV(){const on=pushOn();
 $("#v-alerts").innerHTML=`<h2>Alerts</h2><p class="lead">Reminders to water, warnings about frost, heat and heavy rain, jobs that are due, and news from your team.</p>
 <div class="card" style="margin-bottom:14px"><b>Phone notifications: ${on?"on":"off"}</b><p class="mute" style="margin:4px 0 10px">${NATIVE?"A reminder at 7:00 on the day a planned job is due. Weather warnings and messages appear below when you open the app.":on?"You will get alerts even when PlotTag is closed.":"Turn on to get alerts even when PlotTag is closed. On iPhone, first add PlotTag to your Home Screen."}</p>${on?"":`<button class="btn sm" id="pon">Turn on notifications</button>`} <button class="btn sm ghost" id="pread">Mark all as read</button></div>`
 +(notifs.map(n=>`<div class="card" style="margin-bottom:8px;${n.read_at?"opacity:.7":""}"><b>${esc(n.title)}</b> <span class="mute">${new Date(n.created_at).toLocaleString()}</span><p style="margin:4px 0 0">${esc(n.body||"")}</p>${n.url&&n.url.startsWith("?v=")?`<button class="btn sm ghost" data-go="${esc(n.url.slice(3))}" style="margin-top:6px">Open</button>`:""}</div>`).join("")||`<p class="mute">No alerts yet.</p>`);
 if($("#pon"))$("#pon").onclick=enablePush;
 $("#pread").onclick=async()=>{await sb.from("notifications").update({read_at:new Date().toISOString()}).is("read_at",null);await alertsLoad(true);alertsV()};
 document.querySelectorAll("[data-go]").forEach(b=>b.onclick=()=>view(b.dataset.go));
 if(notifs.some(n=>!n.read_at))sb.from("notifications").update({read_at:new Date().toISOString()}).is("read_at",null).then(()=>{})}

/* ---- billing (admin) ---- */
let plans=[],settings={},invoices=[];
async function billLoad(){const [p,s,i]=await Promise.all([sb.from("plans").select("*").order("price"),sb.from("app_settings").select("*"),sb.from("invoices").select("*").order("created_at",{ascending:false})]);plans=p.data||[];settings=Object.fromEntries((s.data||[]).map(x=>[x.key,x.value]));invoices=i.data||[]}
const lim=v=>v>=9999?"unlimited":v;
async function billV(){const el=$("#v-bill");el.innerHTML="<h2>Billing</h2><p class='mute'>Loading…</p>";await billLoad();
 const cur=plans.find(p=>p.key===org.plan)||{name:org.plan,max_plots:9999,max_members:9999},on=settings.billing_enabled==="true",cc=settings.currency||"SZL";
 el.innerHTML=`<h2>Billing</h2><p class="lead">${on?"Choose a plan for your space.":"PlotTag is free while it is in development. Paid plans will start later and you will be told in advance."}</p>
 <div class="card" style="margin-bottom:16px"><h3>Your plan: ${esc(cur.name)}</h3><p class="mute">Status: ${esc(org.billing_status)}${org.period_end?" · paid until "+esc(org.period_end):""}</p><div class="chips" style="margin-top:0"><span>Plots: ${plots.length} of ${lim(cur.max_plots)}</span><span>People: ${team.length} of ${lim(cur.max_members)}</span></div></div>
 <div class="two">${plans.map(p=>`<div class="card"><h3>${esc(p.name)}</h3><div class="kpi"><b>${p.price>0?esc(cc)+" "+p.price:"Free"}</b><span>${p.price>0?"per month":""}</span></div><p class="mute">Up to ${lim(p.max_plots)} plots and ${lim(p.max_members)} people.<br>${esc(p.perks||"")}</p>${p.key===org.plan?`<span class="pill">Current plan</span>`:p.price>0?`<button class="btn sm" data-pl="${p.key}" ${on?"":"disabled"}>${on?"Choose "+esc(p.name):"Coming soon"}</button>`:""}</div>`).join("")}</div>
 <h3 style="margin-top:20px">Invoices</h3>${invoices.map(v=>`<div class="card" style="margin-bottom:8px"><b>${esc(v.reference)}</b> · ${esc(v.plan)} · ${esc(v.currency)} ${v.amount} · <b>${esc(v.status)}</b> ${v.status==="pending"?`<button class="btn sm" data-pay="${v.id}">Pay now</button>`:""}</div>`).join("")||`<p class="mute">No invoices yet.</p>`}`;
 document.querySelectorAll("[data-pl]").forEach(b=>b.onclick=async()=>{const r=await sb.rpc("create_invoice",{plan_key:b.dataset.pl});if(r.error)return toast(r.error.message);await billLoad();payDlg(r.data.id)});
 document.querySelectorAll("[data-pay]").forEach(b=>b.onclick=()=>payDlg(b.dataset.pay))}
function payDlg(id){const v=invoices.find(x=>x.id===id);if(!v)return;$("#help").innerHTML=hx("Pay invoice "+esc(v.reference))+`<p><b>${esc(v.currency)} ${v.amount}</b> for the ${esc(v.plan)} plan.</p><p style="white-space:pre-wrap">${esc(settings.payment_instructions||"Ask PlotTag for payment details.")}</p><p class="mute">Use <b>${esc(v.reference)}</b> as the payment reference if you can.</p>
 <form class="f" id="pyf">${fld("ptx","Transaction ID from your payment SMS or receipt",`<input id="ptx" required>`,"full")}<div class="full"><button class="btn">I have paid</button></div></form>`;bindHx();$("#help").showModal();
 $("#pyf").onsubmit=async e=>{e.preventDefault();const r=await sb.rpc("submit_payment",{inv:id,txn:$("#ptx").value});if(r.error)return toast(r.error.message);$("#help").close();toast("Thanks. We will confirm your payment soon.");billV()}}

/* ---- growth scene: seed, germination and growth stages. Real farm photos for sky and soil, drawn plants ---- */
const GERM={Tomato:[5,10],Spinach:[5,10],Cabbage:[4,7],Onion:[7,10],Carrot:[10,21],"Green pepper":[7,14],Maize:[4,7],Beans:[5,10],Potato:[14,28]};
const KIND={Tomato:"fruit","Green pepper":"fruit",Spinach:"leafy",Cabbage:"head",Onion:"bulb",Carrot:"root",Potato:"tuber",Maize:"cereal",Beans:"pod"};
const stageName=f=>f<.08?"Seedling with first leaves":f<.25?"Young seedling":f<.55?"Vegetative growth":f<.8?"Flowering and bulking":"Ripening and harvest";
function growScene(cv){const x=cv.getContext("2d"),W=cv.width,H=cv.height,GY=Math.round(H*.56),bx=W/2,H1=n=>{const s=Math.sin(n*127.1+311.7)*43758.5453;return s-Math.floor(s)};
 let st={mode:"none"},wx=null,crop="Tomato",f=0,ft=0,t=0;const bg=new Image(),soil=new Image();later(()=>{bg.src="img/scene-bg.jpg";soil.src="img/soil.jpg"});
 const ok=i=>i.complete&&i.naturalWidth>0,drops=[],stones=[],specks=[],stars=[];
 for(let i=0;i<120;i++)drops.push({x:H1(i)*W,y:H1(i+200)*GY,v:7+H1(i+400)*6});
 for(let i=0;i<14;i++)stones.push([H1(i+50)*W,GY+14+H1(i+90)*(H-GY-24),2+H1(i+130)*5]);
 for(let i=0;i<160;i++)specks.push([H1(i+300)*W,GY+6+H1(i+500)*(H-GY-6),.5+H1(i+700)*1.6]);
 for(let i=0;i<40;i++)stars.push([H1(i+900)*W,H1(i+950)*GY*.7,.6+H1(i+990)*1.4]);
 function backdrop(){const day=!wx||wx.cur.day!==0,c=(wx?wx.cur.cloud:30)/100,rain=!!wx&&wx.cur.rain>0,E=GY+22;
  if(ok(bg)){const r=Math.max(W/bg.naturalWidth,E/bg.naturalHeight),w=bg.naturalWidth*r,h=bg.naturalHeight*r;x.drawImage(bg,(W-w)/2,0,w,h)}else{x.fillStyle="#9fb7c9";x.fillRect(0,0,W,E)}
  if(!day){x.fillStyle="rgba(6,12,36,.74)";x.fillRect(0,0,W,E);stars.forEach(s=>{x.fillStyle="rgba(255,255,255,"+(.5+.5*Math.sin(t/20+s[0])).toFixed(2)+")";x.fillRect(s[0],s[1],s[2],s[2])});x.fillStyle="#f3f0d8";x.beginPath();x.arc(W*.82,48,20,0,7);x.fill();x.fillStyle="rgba(10,16,40,.9)";x.beginPath();x.arc(W*.82+9,43,18,0,7);x.fill()}
  else{const a=.04+.32*c+(rain?.16:0);x.fillStyle=`rgba(70,82,98,${a})`;x.fillRect(0,0,W,E);if(c<.5&&!rain){const g=x.createRadialGradient(W*.8,0,5,W*.8,0,W*.7);g.addColorStop(0,"rgba(255,238,170,.5)");g.addColorStop(1,"rgba(255,238,170,0)");x.fillStyle=g;x.fillRect(0,0,W,E)}}
  const g2=x.createLinearGradient(0,E-46,0,E);g2.addColorStop(0,"rgba(70,48,28,0)");g2.addColorStop(1,"rgba(70,48,28,.9)");x.fillStyle=g2;x.fillRect(0,E-46,W,46);
  if(rain){x.strokeStyle="rgba(205,222,255,.75)";x.lineWidth=1.3;drops.forEach(d=>{x.beginPath();x.moveTo(d.x,d.y);x.lineTo(d.x-2,d.y+13);x.stroke();d.y+=d.v;if(d.y>GY+4){d.y=-12;d.x=H1(d.x+t)*W}})}}
 function ground(){const sh=H-GY;if(ok(soil)){const sw=soil.naturalWidth,sh2=Math.min(soil.naturalHeight,sw*sh/W);x.drawImage(soil,0,0,sw,sh2,0,GY,W,sh)}else{x.fillStyle="#6d4a2c";x.fillRect(0,GY,W,sh)}
  const wet=wx&&wx.cur.rain>0,g=x.createLinearGradient(0,GY,0,H);g.addColorStop(0,wet?"rgba(30,16,6,.35)":"rgba(40,22,8,.08)");g.addColorStop(1,"rgba(15,7,2,.82)");x.fillStyle=g;x.fillRect(0,GY,W,sh);
  x.fillStyle="rgba(20,10,4,.35)";specks.forEach(s=>{x.beginPath();x.arc(s[0],s[1],s[2],0,7);x.fill()});
  stones.forEach((s,i)=>{const g=x.createRadialGradient(s[0]-s[2]*.3,s[1]-s[2]*.3,1,s[0],s[1],s[2]);g.addColorStop(0,"#b9a589");g.addColorStop(1,"#6b5a46");x.fillStyle=g;x.beginPath();x.ellipse(s[0],s[1],s[2],s[2]*.7,H1(i)*3,0,7);x.fill()});
  x.strokeStyle="rgba(255,235,200,.10)";x.lineWidth=1;for(let i=1;i<4;i++){x.beginPath();x.moveTo(0,GY+sh*i/4);for(let k=0;k<=W;k+=40)x.lineTo(k,GY+sh*i/4+Math.sin(k/50+i)*3);x.stroke()}
  x.fillStyle="#7a5434";x.beginPath();x.moveTo(0,GY+8);for(let k=0;k<=W;k+=16)x.lineTo(k,GY+2*Math.sin(k/9)+H1(k)*3);x.lineTo(W,GY+8);x.closePath();x.fill();
  x.strokeStyle="rgba(255,225,170,.35)";x.lineWidth=1.5;x.beginPath();for(let k=0;k<=W;k+=16)x.lineTo(k,GY+2*Math.sin(k/9)+H1(k)*3-1);x.stroke();
  x.strokeStyle="#5f9a3a";x.lineWidth=2;x.lineCap="round";[30,70,110,W-40,W-90,W-140].forEach((gx,i)=>{for(let b=-1;b<=1;b++){x.beginPath();x.moveTo(gx+b*4,GY+3);x.quadraticCurveTo(gx+b*6,GY-8,gx+b*9+Math.sin(t/50+i)*2,GY-14-H1(i+b)*8);x.stroke()}})}
 function leaf(px,py,ang,len,wid,c1,c2){x.save();x.translate(px,py);x.rotate(ang);const g=x.createLinearGradient(0,-wid/2,0,wid/2);g.addColorStop(0,c1);g.addColorStop(.5,c2);g.addColorStop(1,c1);x.fillStyle=g;x.beginPath();x.moveTo(0,0);x.bezierCurveTo(len*.25,-wid*.8,len*.72,-wid*.55,len,0);x.bezierCurveTo(len*.72,wid*.55,len*.25,wid*.8,0,0);x.fill();x.strokeStyle="rgba(0,45,0,.28)";x.lineWidth=.8;x.stroke();
  x.strokeStyle="rgba(255,255,255,.4)";x.lineWidth=Math.max(.7,wid*.035);x.beginPath();x.moveTo(0,0);x.lineTo(len*.96,0);x.stroke();
  if(len>26){x.lineWidth=.6;x.strokeStyle="rgba(255,255,255,.24)";for(let i=1;i<5;i++){const u=i/5;x.beginPath();x.moveTo(len*u,0);x.lineTo(len*(u+.13),-wid*.4*(1-u*.4));x.moveTo(len*u,0);x.lineTo(len*(u+.13),wid*.4*(1-u*.4));x.stroke()}}x.restore()}
 function compound(px,py,ang,len,c1,c2,n){x.save();x.translate(px,py);x.rotate(ang);x.strokeStyle="#5d9a3a";x.lineWidth=2;x.lineCap="round";x.beginPath();x.moveTo(0,0);x.lineTo(len,0);x.stroke();for(let i=1;i<=n;i++){const u=i/(n+1),l=len*(.36-u*.14),s=i%2?-1:1;leaf(len*u,0,s*(1-u*.3),l,l*.55,c1,c2)}leaf(len,0,0,len*.28,len*.16,c1,c2);x.restore()}
 function frond(px,py,ang,len){x.save();x.translate(px,py);x.rotate(ang);x.strokeStyle="#4f9a3a";x.lineWidth=1.5;x.beginPath();x.moveTo(0,0);x.quadraticCurveTo(len*.5,-len*.08,len,0);x.stroke();for(let i=1;i<=7;i++){const u=i/8,l=len*.24*(1-u*.5);leaf(len*u,0,-1.1+u*.2,l,l*.36,"#3f8a35","#79bd55");leaf(len*u,0,1.1-u*.2,l,l*.36,"#3f8a35","#79bd55")}x.restore()}
 function strap(px,py,dir,len,w){x.save();x.translate(px,py);const g=x.createLinearGradient(0,-len*.4,0,w*2);g.addColorStop(0,"#8ccd5a");g.addColorStop(1,"#4f8f35");x.fillStyle=g;x.beginPath();x.moveTo(0,0);x.bezierCurveTo(dir*len*.4,-len*.55,dir*len*.9,-len*.5,dir*len,len*.12);x.bezierCurveTo(dir*len*.8,-len*.38,dir*len*.4,-len*.42+w,0,w*.7);x.closePath();x.fill();x.strokeStyle="rgba(255,255,255,.45)";x.lineWidth=1;x.beginPath();x.moveTo(0,0);x.bezierCurveTo(dir*len*.4,-len*.5,dir*len*.9,-len*.47,dir*len,len*.12);x.stroke();x.restore()}
 function flower(px,py,r,c){for(let i=0;i<5;i++){const a=i*1.2566+t/300;x.fillStyle=c;x.beginPath();x.ellipse(px+Math.cos(a)*r*.8,py+Math.sin(a)*r*.8,r*.7,r*.36,a,0,7);x.fill()}x.fillStyle="#f2a900";x.beginPath();x.arc(px,py,r*.42,0,7);x.fill()}
 function tomato(px,py,r,s){const hue=100-s*100,g=x.createRadialGradient(px-r*.35,py-r*.35,r*.1,px,py,r);g.addColorStop(0,`hsl(${hue},75%,62%)`);g.addColorStop(.6,`hsl(${hue},70%,45%)`);g.addColorStop(1,`hsl(${hue},70%,28%)`);x.fillStyle=g;x.beginPath();x.ellipse(px,py,r,r*.92,0,0,7);x.fill();x.fillStyle="rgba(255,255,255,.55)";x.beginPath();x.ellipse(px-r*.4,py-r*.4,r*.18,r*.1,-.6,0,7);x.fill();x.fillStyle="#3f8a2e";for(let i=0;i<5;i++){const a=i*1.2566-1.57;x.beginPath();x.ellipse(px+Math.cos(a)*r*.32,py-r*.8+Math.sin(a)*r*.1,r*.3,r*.07,a,0,7);x.fill()}}
 function pepper(px,py,w,h,s){const hue=110-s*110,g=x.createLinearGradient(px-w,0,px+w,0);g.addColorStop(0,`hsl(${hue},65%,26%)`);g.addColorStop(.35,`hsl(${hue},65%,52%)`);g.addColorStop(1,`hsl(${hue},65%,24%)`);x.fillStyle=g;x.beginPath();x.moveTo(px-w,py);x.bezierCurveTo(px-w*1.1,py+h*.7,px-w*.4,py+h,px,py+h);x.bezierCurveTo(px+w*.4,py+h,px+w*1.1,py+h*.7,px+w,py);x.quadraticCurveTo(px,py-h*.15,px-w,py);x.fill();x.fillStyle="#3f8a2e";x.fillRect(px-1.5,py-h*.2,3,h*.22)}
 function pod(px,py,len,s){x.save();x.translate(px,py);x.lineCap="round";x.strokeStyle=`hsl(100,${50+s*10}%,${36+s*8}%)`;x.lineWidth=6;x.beginPath();x.moveTo(0,0);x.quadraticCurveTo(7,len*.5,2,len);x.stroke();x.strokeStyle="rgba(255,255,255,.3)";x.lineWidth=1.5;x.beginPath();x.moveTo(-1,2);x.quadraticCurveTo(5,len*.5,0,len-2);x.stroke();x.restore()}
 function cob(px,py,s){x.save();x.translate(px,py);x.rotate(.15);const L=22+s*20,W2=6+s*5;x.fillStyle="#8cc152";x.beginPath();x.moveTo(0,-L*.1);x.bezierCurveTo(W2*1.6,L*.2,W2*1.4,L*.8,0,L);x.bezierCurveTo(-W2*1.4,L*.8,-W2*1.6,L*.2,0,-L*.1);x.fill();const g=x.createLinearGradient(-W2,0,W2,0);g.addColorStop(0,"#d9a82a");g.addColorStop(.5,"#f6d44f");g.addColorStop(1,"#c8921c");x.fillStyle=g;x.beginPath();x.ellipse(0,L*.45,W2*.8,L*.42,0,0,7);x.fill();x.strokeStyle="rgba(120,80,0,.35)";x.lineWidth=.8;for(let i=-2;i<=2;i++){x.beginPath();x.moveTo(i*W2*.3,L*.1);x.lineTo(i*W2*.3,L*.8);x.stroke()}x.strokeStyle="#c9a76a";x.lineWidth=1;for(let i=0;i<6;i++){x.beginPath();x.moveTo(0,-L*.1);x.lineTo((i-2.5)*3,-L*.1-9);x.stroke()}x.restore()}
 function roots(len,spread,f){x.lineCap="round";const n=8;x.strokeStyle="rgba(244,233,208,.95)";for(let i=0;i<n;i++){x.lineWidth=4.2*(1-i/n)+1;x.beginPath();x.moveTo(bx,GY+len*i/n);x.lineTo(bx,GY+len*(i+1)/n);x.stroke()}
  const L=4+Math.floor(f*7);for(let j=1;j<=L;j++){const sd=j%2?1:-1,y=GY+len*(.1+.8*j/(L+1)),l=spread*(.35+H1(j)*.65)*(1-j/(L+3));x.strokeStyle="rgba(240,228,200,.9)";x.lineWidth=1.8;x.beginPath();x.moveTo(bx,y);x.quadraticCurveTo(bx+sd*l*.6,y+4,bx+sd*l,y+l*.45);x.stroke();x.lineWidth=.7;x.strokeStyle="rgba(240,228,200,.55)";for(let h=1;h<=5;h++){const u=h/6,px=bx+sd*l*u,py=y+l*.45*u*u+2;x.beginPath();x.moveTo(px,py);x.lineTo(px+sd*3,py+5);x.stroke()}}}
 function carrot(s){const L=20+s*100,Wd=5+s*9,g=x.createLinearGradient(bx-Wd,0,bx+Wd,0);g.addColorStop(0,"#d9701a");g.addColorStop(.5,"#ff9a2e");g.addColorStop(1,"#c4600f");x.fillStyle=g;x.beginPath();x.moveTo(bx-Wd,GY);x.bezierCurveTo(bx-Wd,GY+L*.5,bx-2,GY+L*.9,bx,GY+L);x.bezierCurveTo(bx+2,GY+L*.9,bx+Wd,GY+L*.5,bx+Wd,GY);x.closePath();x.fill();x.strokeStyle="rgba(120,50,0,.35)";x.lineWidth=1;for(let i=1;i<7;i++){const y=GY+L*i/8,w=Wd*(1-i/9);x.beginPath();x.moveTo(bx-w,y);x.lineTo(bx-w*.3,y+2);x.stroke()}}
 function tubers(s){[[-46,30,.3],[34,46,-.4],[-12,70,.2],[52,26,.5],[-62,58,-.2]].forEach(([dx,dy,a],i)=>{const rx=(8+s*14)*(.8+H1(i)*.4),ry=rx*.75,g=x.createRadialGradient(bx+dx-rx*.3,GY+dy-ry*.3,2,bx+dx,GY+dy,rx);g.addColorStop(0,"#ead39d");g.addColorStop(1,"#a8824a");x.fillStyle=g;x.beginPath();x.ellipse(bx+dx,GY+dy,rx,ry,a,0,7);x.fill();x.fillStyle="rgba(90,60,20,.5)";[[.3,.1],[-.4,.3],[.1,-.4]].forEach(([u,v])=>{x.beginPath();x.arc(bx+dx+u*rx,GY+dy+v*ry,1.2,0,7);x.fill()})})}
 function bulb(s){const r=10+s*26,g=x.createRadialGradient(bx-r*.3,GY-r*.5,2,bx,GY-r*.3,r*1.2);g.addColorStop(0,"#f6e1b0");g.addColorStop(.6,"#d9a85a");g.addColorStop(1,"#a8742e");x.fillStyle=g;x.beginPath();x.ellipse(bx,GY-r*.35,r,r*.85,0,0,7);x.fill();x.strokeStyle="rgba(120,70,20,.35)";x.lineWidth=1;for(let i=-2;i<=2;i++){x.beginPath();x.ellipse(bx,GY-r*.35,Math.abs(r*i/2.6)+1,r*.85,0,-1.2,1.2);x.stroke()}}
 function head(s){const r=12+s*36,cy=GY-r*.75,g=x.createRadialGradient(bx-r*.3,cy-r*.3,r*.1,bx,cy,r);g.addColorStop(0,"#d6ecbc");g.addColorStop(.7,"#8fc47a");g.addColorStop(1,"#5f9a55");x.fillStyle=g;x.beginPath();x.arc(bx,cy,r,0,7);x.fill();x.strokeStyle="rgba(255,255,255,.35)";x.lineWidth=1.3;for(let i=0;i<4;i++){x.beginPath();x.arc(bx+(i-1.5)*r*.2,cy,r*(.95-i*.1),-1.9,1.9);x.stroke()}}
 function plant(f){const k=KIND[crop]||"fruit",sway=Math.sin(t/45)*.035,tx=bx;
  x.fillStyle="rgba(0,0,0,.28)";x.beginPath();x.ellipse(bx,GY+4,10+f*34,3+f*4,0,0,7);x.fill();
  const rosette=["leafy","head","bulb","root"].includes(k),hMax=k==="cereal"?H*.5:rosette?H*.12:k==="tuber"?H*.3:H*.4,sh=hMax*Math.pow(Math.min(1,f*1.1),.7);
  roots(14+f*(H-GY-40),10+f*80,f);if(k==="root"&&f>.3)carrot(Math.min(1,(f-.3)/.7));if(k==="tuber"&&f>.38)tubers(Math.min(1,(f-.38)/.62));
  if(!rosette){const w=3+f*5,g=x.createLinearGradient(bx-w,0,bx+w,0);g.addColorStop(0,"#3f7a2c");g.addColorStop(.5,"#7cbd4f");g.addColorStop(1,"#3f7a2c");x.strokeStyle=g;x.lineWidth=w;x.lineCap="round";x.beginPath();x.moveTo(bx,GY);x.quadraticCurveTo(bx+Math.sin(t/60)*3*f,GY-sh*.5,tx+sway*sh,GY-sh);x.stroke()}
  if(f<.1){const s=f/.1;leaf(tx,GY-sh,-Math.PI+.35+sway,18+s*16,9+s*7,"#9bd16c","#c9ec9a");leaf(tx,GY-sh,-.35+sway,18+s*16,9+s*7,"#9bd16c","#c9ec9a");return}
  if(k==="leafy"||k==="head"){const n=6+Math.floor(f*9),big=k==="head";for(let i=0;i<n;i++){const a=-Math.PI*(.07+.86*i/(n-1))+sway,l=(big?34:30)+f*(big?66:58);leaf(bx,GY-2,a,l*(.7+.3*H1(i)),l*(k==="leafy"?.62:.8)*(.7+.3*H1(i+9)),big?"#4f8f6a":"#2f7d32",big?"#8fc9a4":"#5fb04a")}if(big&&f>.4)head(Math.min(1,(f-.4)/.6));return}
  if(k==="bulb"){const n=5+Math.floor(f*6);for(let i=0;i<n;i++){const a=-Math.PI/2+(i-(n-1)/2)*.2+sway,L=40+f*H*.28*(.7+.3*H1(i));x.strokeStyle="#4f9a3a";x.lineCap="round";for(let q=0;q<3;q++){x.lineWidth=5-q*1.5;x.beginPath();x.moveTo(bx,GY-4);x.quadraticCurveTo(bx+Math.cos(a)*L*.5,GY-Math.sin(-a)*L*.5-4,bx+Math.cos(a)*L*(1-q*.12),GY-L*(1-q*.12)*.95);x.stroke()}}if(f>.28)bulb(Math.min(1,(f-.28)/.72));return}
  if(k==="root"){const n=4+Math.floor(f*6);for(let i=0;i<n;i++)frond(bx,GY-3,-Math.PI/2+(i-(n-1)/2)*.28+sway,40+f*H*.2*(.7+.3*H1(i)));return}
  if(k==="cereal"){const n=3+Math.floor(f*8);for(let i=0;i<n;i++){const u=(i+1)/(n+1);strap(bx+sway*sh*u,GY-sh*u*.95,i%2?1:-1,40+f*70*(1-u*.3),5+f*4)}if(f>.55)x.strokeStyle="#c9b84a",x.lineWidth=2,[-2,-1,0,1,2].forEach(i=>{x.beginPath();x.moveTo(tx,GY-sh);x.lineTo(tx+i*7,GY-sh-20);x.stroke()});if(f>.78)cob(bx+16,GY-sh*.5,Math.min(1,(f-.78)/.22));return}
  const n=3+Math.floor(f*8);for(let i=0;i<n;i++){const u=(i+1)/(n+1),side=i%2?1:-1,len=(24+f*52)*(1-u*.3),y=GY-sh*u,px=bx+sway*sh*u;
   if(k==="pod")for(let q=-1;q<=1;q++)leaf(px+side*4,y,(side>0?-.7:-Math.PI+.7)+q*.5,len*.5,len*.45,"#3f8a35","#79bd55");else compound(px+side*3,y,side>0?-.55-.25*u:-Math.PI+.55+.25*u,len,"#3b8a34","#7cc05a",Math.min(4,2+Math.floor(f*3)))}
  if(f>=.5&&f<.82){const m=3+Math.floor((f-.5)*12);for(let i=0;i<m;i++){const u=(i+1)/(m+1);flower(bx+(i%2?14:-14)*(1-u*.4),GY-sh*(.45+u*.55),5,k==="tuber"?"#efe6ff":k==="pod"?"#fbe6f0":"#ffe14a")}}
  if(f>=.78){const s=Math.min(1,(f-.78)/.22),m=5;for(let i=0;i<m;i++){const u=(i+1)/(m+1),px=bx+(i%2?20:-20),py=GY-sh*(.3+u*.5);if(crop==="Tomato")tomato(px,py+8,7+s*6,s);else if(k==="fruit")pepper(px,py,5+s*4,13+s*10,s);else if(k==="pod")pod(px,py,18+s*16,s)}}}
 function seed(){const sy=GY+52,p=st.prog??.3;const shape=(px,py,sc,rot,a,b)=>{x.save();x.translate(px,py);x.rotate(rot);const g=x.createRadialGradient(-3*sc,-3*sc,1,0,0,10*sc);g.addColorStop(0,a);g.addColorStop(1,b);x.fillStyle=g;x.beginPath();x.ellipse(0,0,9*sc,6*sc,0,0,7);x.fill();x.restore()};
  if(st.mode==="failed"){shape(bx,sy+4,1.1,.3,"#6b4f36","#2b1d12");x.fillStyle="rgba(150,160,150,.5)";[[-12,8],[8,10],[-4,15],[14,2]].forEach(([a,b])=>{x.beginPath();x.arc(bx+a,sy+b,2,0,7);x.fill()});return}
  const halo=x.createRadialGradient(bx,sy,4,bx,sy,38);halo.addColorStop(0,"rgba(30,16,6,.45)");halo.addColorStop(1,"rgba(30,16,6,0)");x.fillStyle=halo;x.beginPath();x.arc(bx,sy,38,0,7);x.fill();
  const sc=1+(st.mode==="seed"?p*.35:.4);shape(bx,sy,sc,.3,"#efd9a4","#b8935a");
  if(st.mode==="seed"){x.fillStyle="rgba(130,185,255,.85)";for(let i=0;i<5;i++){const a=t/30+i*1.3;x.beginPath();x.arc(bx+Math.cos(a)*26,sy+Math.sin(a)*15,2,0,7);x.fill()}return}
  const rl=st.mode==="sprout"?10+p*42:52;x.lineCap="round";x.strokeStyle="#f6edd8";for(let q=0;q<3;q++){x.lineWidth=3.2-q*.9;x.beginPath();x.moveTo(bx-8,sy+5);x.quadraticCurveTo(bx-15,sy+rl*.5,bx-8+q,sy+rl*(1-q*.1));x.stroke()}
  x.lineWidth=.7;x.strokeStyle="rgba(246,237,216,.7)";for(let h=1;h<6;h++){const yy=sy+8+h*rl/7;x.beginPath();x.moveTo(bx-11,yy);x.lineTo(bx-16,yy+3);x.moveTo(bx-10,yy+2);x.lineTo(bx-5,yy+5);x.stroke()}
  if(st.mode==="check"||p>.5){const reach=st.mode==="check"?1:(p-.5)/.5,top=sy-6-reach*(sy-GY+8);x.strokeStyle="#cfe9a0";x.lineWidth=3;x.beginPath();x.moveTo(bx+4,sy-4);x.quadraticCurveTo(bx+12,(sy+top)/2,bx+5,top);x.stroke();if(reach>=.95){leaf(bx+5,top,-Math.PI+.5,13,6,"#9bd16c","#c9ec9a");leaf(bx+5,top,-.5,13,6,"#9bd16c","#c9ec9a")}}}
 (function frame(){requestAnimationFrame(frame);if(!cv.offsetParent)return;t++;x.clearRect(0,0,W,H);backdrop();ground();
  if(st.mode==="grow"){f+=(ft-f)*.09;plant(f)}else if(["seed","sprout","check","failed"].includes(st.mode))seed()})();
 return{set(p,s,w,snap){crop=p.crop;st=s;wx=w;if(s.mode==="grow"){ft=s.f;if(snap||f===0)f=snap?s.f:.01}else f=0}}}

let gs=null,wxNow=null,tlTimer=0;
function growState(p){const k=KB[p.crop],R=recs.filter(r=>r.plot_id===p.id),pl=R.filter(r=>r.type==="planting"&&r.status==="done").sort((a,b)=>b.rec_date.localeCompare(a.rec_date))[0];
 if(!pl)return{mode:"none",text:"Log a planting (status Done) to start the growth view."};if(!k)return{mode:"none",text:"No growth guide for this crop yet."};
 const day=Math.floor((new Date(today())-new Date(pl.rec_date))/864e5),g=GERM[p.crop]||[5,10];if(day<0)return{mode:"none",text:"Your planting date is in the future."};
 const ge=R.filter(r=>r.type==="germination"&&r.status==="done"&&r.rec_date>=pl.rec_date).sort((a,b)=>b.rec_date.localeCompare(a.rec_date))[0];
 if(ge&&+ge.qty<=0)return{mode:"failed",day,text:`Day ${day}: no seedlings came up. Re-sow, and check seed age, planting depth and moisture.`};
 if(ge){const f=Math.min(1,Math.max(.04,(day-g[0])/(k.d[1]-g[0])));return{mode:"grow",day,f,text:`Day ${day}: ${stageName(f).toLowerCase()}. ${ge.qty}% of seeds germinated. Harvest expected ${hvR(p.crop,pl.rec_date)}.`}}
 if(day<g[0])return{mode:"seed",day,prog:day/g[0],text:`Day ${day}: the seed is soaking up water. Sprouts usually appear after ${g[0]} to ${g[1]} days.`};
 if(day<=g[1])return{mode:"sprout",day,prog:(day-g[0])/(g[1]-g[0]+1),text:`Day ${day}: germination window. Look for sprouts, then log a germination check.`};
 return{mode:"check",day,text:`Day ${day}: sprouts should be up by now. Log a germination check so PlotTag can follow growth.`}}
function modeForDay(p,v){const k=KB[p.crop],g=GERM[p.crop]||[5,10];
 if(v<g[0])return{mode:"seed",day:v,prog:v/g[0],text:`Day ${v}: the seed soaks up water and swells.`};
 if(v<g[1])return{mode:"sprout",day:v,prog:(v-g[0])/(g[1]-g[0]),text:`Day ${v}: the root and shoot push out of the seed.`};
 const f=Math.min(1,Math.max(.04,(v-g[0])/(k.d[1]-g[0])));return{mode:"grow",day:v,f,text:`Day ${v}: ${stageName(f).toLowerCase()}.`}}
function growUI(p){const k=KB[p.crop],s=growState(p),el=$("#gctl"),photo=p.photo_url?`<img src="${esc(p.photo_url)}" alt="Photo of your field" style="width:100%;border-radius:14px;margin-top:10px;max-height:190px;object-fit:cover">`:"";
 if(!k||s.mode==="none"){el.innerHTML=`<p class="note">${esc(s.text)}</p>`+photo;return}
 const g=GERM[p.crop]||[5,10],cd=Math.min(s.day,k.d[1]);
 el.innerHTML=`<p class="note ${s.mode==="failed"?"bad":s.mode==="grow"?"ok":""}" id="gtx">${esc(s.text)}</p><label for="gsl">Preview growth: day <b id="gdy">${cd}</b> of about ${k.d[1]}</label><input id="gsl" type="range" min="0" max="${k.d[1]}" value="${cd}"><div class="row" style="margin-top:8px"><button class="btn sm ghost" id="grp">Replay growth</button><button class="btn sm" id="ggl">Log germination check</button></div><p class="mute" style="font-size:12px;margin:6px 0 0">An illustration of typical growth, not a photo of your crop.</p>`+photo;
 $("#gsl").oninput=e=>{clearInterval(tlTimer);const v=+e.target.value;$("#gdy").textContent=v;const m=modeForDay(p,v);gs.set(p,m,wxNow,true);$("#gtx").textContent=v===s.day?s.text:"Preview: "+m.text};
 $("#grp").onclick=()=>{clearInterval(tlTimer);const end=Math.max(1,s.day),t0=performance.now(),dur=2800;tlTimer=setInterval(()=>{const q=Math.min(1,(performance.now()-t0)/dur),v=Math.round(end*q);
  if(q>=1){clearInterval(tlTimer);gs.set(p,s,wxNow,true);$("#gsl").value=cd;$("#gdy").textContent=cd;$("#gtx").textContent=s.text;return}
  gs.set(p,modeForDay(p,v),wxNow,true);$("#gsl").value=v;$("#gdy").textContent=v;$("#gtx").textContent="Replaying: day "+v+" of "+end},50)};
 $("#ggl").onclick=()=>{setTab("log");$("#jt").value="germination";$("#jt").dispatchEvent(new Event("change"));$("#ji").value="Germination check";$("#jform").scrollIntoView({behavior:"smooth"});$("#jq").focus()}}

/* ================= v6 additions: look and feel, roles, market ================= */
/* ---- theme (colour palette, light or dark, text size, animations) ---- */
const PAL={Meadow:"#0a7a41",Sunrise:"#b84a0a",Ocean:"#0a6c88",Berry:"#98307f",Earth:"#77552a"};
const darkMq=matchMedia("(prefers-color-scheme:dark)");
function applyTheme(){const t=lg("plottag.theme")||{},r=document.documentElement,dark=t.mode==="dark"||(t.mode!=="light"&&darkMq.matches);r.dataset.mode=dark?"dark":"light";r.dataset.accent=t.pal||"Meadow";r.dataset.motion=t.motion||"on";r.style.setProperty("--fs",t.size==="large"?"18px":"16px");document.querySelector('meta[name="theme-color"]').content=dark?"#000000":"#ffffff";nativeTheme(dark)}
applyTheme();darkMq.addEventListener("change",applyTheme);
/* ---- splash ---- */
function splashOff(){const sp=$("#splash");if(sp&&!sp.classList.contains("out")){sp.classList.add("out");setTimeout(()=>sp.remove(),350)}}
setTimeout(splashOff,4000); // gate() normally hides it as soon as there is something to show
/* ---- photos (your own farm photos in /img) ---- */
const PHOTOS=["img/watering-1.jpg","img/field-1.jpg","img/field-3.jpg","img/field-5.jpg","img/field-2.jpg"];
const todayPhoto=()=>PHOTOS[new Date().getDate()%PHOTOS.length];
/* ---- icons and bottom bar ---- */
const ICON={back:'<path d="M15 5l-7 7 7 7"/>',sun:'<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.600 5.600L7 7M17 17l1.400 1.400M18.400 5.600L17 7M7 17l-1.400 1.400"/>',moon:'<path d="M20 14.500A8 8 0 019.500 4 8 8 0 1020 14.500z"/>',cloud:'<path d="M7 18a4 4 0 01-.500-8 6 6 0 0111.500 1.500A3.300 3.300 0 0117.500 18z"/>',rain:'<path d="M7 14a4 4 0 01-.500-8A6 6 0 0118 7.500 3.300 3.300 0 0117.500 14z"/><path d="M8 17.500l-1 2.500M12.500 17.500l-1 2.500M17 17.500L16 20"/>',home:'<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/>',leaf:'<path d="M20 4C10 4 4 9 4 16c0 2 .5 3 .5 3s1 .5 3 .5C14.500 19.500 20 13.500 20 4z"/><path d="M4 20c3-5 6-8 10-10"/>',bell:'<path d="M18 8a6 6 0 10-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.700 21a2 2 0 01-3.400 0"/>',user:'<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>',inbox:'<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.500 5h13L22 12v6a2 2 0 01-2 2H4a2 2 0 01-2-2v-6z"/>',store:'<path d="M3 9l1-5h16l1 5"/><path d="M4 9v11h16V9"/><path d="M9 20v-6h6v6"/>',users:'<circle cx="9" cy="8" r="3.500"/><path d="M2 20c0-3.500 3-5.500 7-5.500s7 2 7 5.500"/><path d="M16 4.500a3.500 3.500 0 010 7"/><path d="M18 14.700c2.400.6 4 2.200 4 5.300"/>',shield:'<path d="M12 3l8 3v6c0 5-3.500 8-8 9-4.500-1-8-4-8-9V6z"/>'};
const NAV={farmer:[["home","Home","home"],["plots","Plots","leaf"],["alerts","Alerts","bell"],["settings","Profile","user"]],
 officer:[["home","Home","home"],["plots","Plots","leaf"],["inbox","Requests","inbox"],["notes","Notices","bell"],["settings","Profile","user"]],
 admin:[["home","Home","home"],["plots","Plots","leaf"],["market","Market","store"],["team","Team","users"],["settings","Profile","user"]],
 market:[["home","Home","home"],["market","Market","store"],["alerts","Alerts","bell"],["settings","Profile","user"]],
 platform:[["home","Home","home"],["plat","Platform","shield"],["market","Market","store"],["inbox","Support","inbox"],["settings","Profile","user"]]};
const roleKey=()=>me.platform?"platform":(me.agent&&!me.org_id)?"agent":(org&&org.kind==="extension"&&me.role!=="market")?"ext":me.role;
const svg=i=>`<svg viewBox="0 0 24 24">${ICON[i]}</svg>`;
function buildNav(){$("#bnav").innerHTML=(NAV[roleKey()]||NAV.farmer).filter(([v])=>featView(v)).map(([v,l,i])=>`<button data-v="${v}" aria-label="${l}">${svg(i)}<span>${l}</span></button>`).join("");$("#bnav").querySelectorAll("button").forEach(b=>b.onclick=()=>view(b.dataset.v))}
function navSync(v){document.querySelectorAll("#bnav button").forEach(b=>b.setAttribute("aria-current",b.dataset.v===v?"page":"false"))}
function roleUI(){buildNav();const mk=me.role==="market",pl=roleKey()==="platform"&&!me.org_id,h=(v,x)=>{const b=document.querySelector(`#tabs [data-v="${v}"]`);if(b)b.classList.toggle("hide",x)};
 h("plots",mk||pl);h("dash",mk||pl);$("#tm").classList.toggle("hide",!(admin()||mk||me.platform));
 ["dash","market"].forEach(v=>{if(!featView(v)){const b=document.querySelector(`#tabs [data-v="${v}"]`);if(b)b.classList.add("hide")}});
 ["ext","learn","community","faq"].forEach(v=>{const b=document.querySelector(`#tabs [data-v="${v}"]`);if(b)b.classList.toggle("hide",!featView(v)||(v==="faq"&&!staff())||(v==="learn"&&me.role==="market")||(v==="community"&&me.role==="market"))});applyFeatures()}
function welcome(){}
/* ---- extra sign-in options ---- */
if(CFG.GOOGLE_LOGIN){$("#gbtn").classList.remove("hide");$("#gbtn").onclick=()=>sb.auth.signInWithOAuth({provider:"google",options:{redirectTo:SITE}})}else $("#vbtn").style.gridColumn="1/-1";
$("#fm").onsubmit=async e=>{e.preventDefault();const r=await sb.rpc("become_market",{biz:$("#mb").value,ph:$("#mp").value});if(r.error)return toast(r.error.message);sb.auth.getSession().then(x=>onSession(x.data.session))};
function bindSr(){document.querySelectorAll("[data-sr]").forEach(x=>x.onchange=async()=>{const r=await sb.rpc("platform_set_role",{uid:x.dataset.sr,new_role:x.value});toast(r.error?r.error.message:"Role updated")})}

/* ---- home ---- */
const greet=()=>{const h=new Date().getHours();return h<12?"Good morning":h<18?"Good afternoon":"Good evening"};
const ini=n=>String(n||"?").trim().split(/\s+/).slice(0,2).map(x=>x[0]).join("").toUpperCase();
const avatar=sz=>me.avatar_url?`<img class="av" style="width:${sz}px;height:${sz}px" src="${esc(me.avatar_url)}" alt="">`:`<span class="av" style="width:${sz}px;height:${sz}px;font-size:${Math.round(sz/2.6)}px">${esc(ini(me.full_name||me.email))}</span>`;
function tileAction(k){({add:()=>openPlotForm(),scan:()=>$("#scan").click(),help:()=>{$("#help").showModal();helpMenu()},qrall:()=>qrAll()}[k]||(()=>view(k)))()}
const wxIcon=(c,day)=>c>=51&&c<=67||c>=80?"rain":c>=2?"cloud":day===0?"moon":"sun";
function wxCard(w,n){if(!w)return `<div class="wx-now">${svg("cloud")}<div><span><strong>Weather</strong></span><span class="mute">${n}</span></div></div>`;
 return `<div class="wx-now">${svg(wxIcon(w.cur.code,w.cur.day))}<b>${Math.round(w.cur.t)}°</b><div><span><strong>${wxText(w.cur.code)}</strong></span><span class="mute">${n?esc(n)+"<br>":""}Humidity ${w.cur.rh}%, wind ${Math.round(w.cur.wind)} km/h</span></div></div><div class="wx-days">${w.days.slice(0,5).map((d,i)=>`<div><i>${i?new Date(d.d+"T12:00").toLocaleDateString(undefined,{weekday:"short"}):"Today"}</i><b>${Math.round(d.tmax)}°</b><i>${Math.round(d.tmin)}°<br>${Math.round(d.rain)} mm</i></div>`).join("")}</div>`}
const stChip=s=>s.mode==="failed"?`<span class="chip bad">Re-sow</span>`:["sprout","check"].includes(s.mode)?`<span class="chip warn">Check sprouts</span>`:s.mode==="grow"&&s.f>=.8?`<span class="chip">Near harvest</span>`:s.day!=null?`<span class="chip">Day ${s.day}</span>`:`<span class="chip">Not planted</span>`;
function homeV(){const el=$("#v-home"),role=roleKey(),unread=notifs.filter(n=>!n.read_at).length;
 const title={farmer:"What are we growing today?",officer:"Farmers are counting on your advice",admin:"Your farm at a glance",market:"Fresh produce, straight from the farm",platform:"Running PlotTag",agent:"People are waiting for your reply",ext:"Farmers are waiting for your answers"}[role]||"Welcome";
 let A={farmer:[["Add plot","add"],["Scan tag","scan"],["Crops","crops"],["Learn","learn"]],officer:[["Requests","inbox"],["Scan tag","scan"],["Crops","crops"],["Space FAQ","faq"]],admin:[["Add plot","add"],["Scan tag","scan"],["Crops","crops"],["QR codes","qrall"]],market:[["Browse","market"],["Alerts","alerts"],["Notices","notes"],["Profile","settings"]],platform:[["Platform","plat"],["Market","market"],["Support","inbox"],["Notices","notes"]],agent:[["Support desk","inbox"],["Notices","notes"],["Contacts","ext"],["Profile","settings"]],ext:[["Questions","inbox"],["Learning","learn"],["Crops","crops"],["Space FAQ","faq"]]}[role]||[];A=A.filter(([l,k])=>featView(k));
 const up=recs.filter(r=>r.status==="planned").sort((a,b)=>a.rec_date.localeCompare(b.rec_date)),farm=!["market","platform","agent","ext"].includes(role);
 const q0=$("#hsearch")&&document.activeElement===$("#hsearch")?$("#hsearch").value:null;
 el.innerHTML=`<div class="hhead"><div><h2>${greet()}, ${esc((me.full_name||me.email||"").split(" ")[0])}</h2><div class="mute">${title}</div></div><div class="row" style="flex-wrap:nowrap"><button class="ib" id="hbell" aria-label="Alerts${unread?", "+unread+" new":""}">${svg("bell")}${unread?`<i class="dot"></i>`:""}</button><button class="ib" id="hav" aria-label="Profile and settings">${avatar(44)}</button></div></div>
 <button class="wx" id="hwx" type="button"></button>
 ${plots.length?`<input class="find" id="hsearch" type="search" placeholder="Find a plot by name or code" aria-label="Find a plot">`:""}
 <div class="qa">${A.map(([l,k])=>`<button data-k="${k}"><i>${svg(TILEI[k]||"leaf")}</i>${l}</button>`).join("")}</div>
 <div id="hbody">${role==="market"?`<div class="sech"><h3>Available now</h3><button class="linkbtn" data-k="market">See all</button></div><div class="scroll" id="hmk"><p class="mute">Loading…</p></div>`
  :!farm?`<div class="kpis" id="hpl" style="margin-top:24px"></div>`
  :`<div class="sech"><h3>To do</h3><button class="linkbtn" data-k="tasks">See all${up.length>3?" "+up.length:""}</button></div>${up.length?`<div class="card tasks">${up.slice(0,3).map(taskRow).join("")}</div>`:`<div class="card"><b>Nothing planned</b><p class="mute" style="margin:4px 0 0">Tap See all to plan watering, spraying or harvest.</p></div>`}
  <div class="sech"><h3>Your plots</h3><button class="linkbtn" data-k="plots">See all</button></div><div class="scroll">${plots.slice(0,12).map(p=>{const s=growState(p),k=KB[p.crop];return `<button class="pcard" data-p="${p.id}"><span class="ph" style="${plotPic(p)}">${stChip(s)}</span><span class="pb"><b>${esc(p.name||p.code)}</b><span>${esc(p.crop)}${s.day!=null&&k?" · day "+s.day+" of "+k.d[1]:""}</span><i class="prog"><i style="width:${s.day!=null&&k?Math.min(100,Math.round(s.day/k.d[1]*100)):0}%"></i></i></span></button>`}).join("")||`<p class="mute">No plots yet. Tap Add plot to start.</p>`}</div>`}
  ${role!=="market"?`<div class="sech"><h3>Crop guides</h3><button class="linkbtn" data-k="crops">See all</button></div><div class="scroll" id="hcrops">${CROPS.map(c=>`<button class="ccard" data-c="${esc(c)}"><i></i>${esc(c)}</button>`).join("")}</div>`:""}${notices.length?`<div class="sech"><h3>Notices</h3><button class="linkbtn" data-k="notes">See all</button></div>`:""}${notices.slice(0,2).map(n=>`<div class="card" style="margin-bottom:10px"><b>${esc(n.title)}</b><p style="margin:4px 0 0">${esc(n.body)}</p></div>`).join("")}</div>`;
 $("#hbell").onclick=()=>view("alerts");$("#hav").onclick=()=>view("settings");bindDone(el);
 el.querySelectorAll("[data-k]").forEach(b=>b.onclick=()=>tileAction(b.dataset.k));el.querySelectorAll("[data-p]").forEach(b=>b.onclick=()=>pick(b.dataset.p));el.querySelectorAll("[data-c]").forEach(b=>b.onclick=()=>cropInfo(b.dataset.c));
 const hs=$("#hsearch");if(hs){if(q0!==null){hs.value=q0;hs.focus()}hs.onkeydown=e=>{if(e.key!=="Enter")return;const q=e.target.value.trim().toLowerCase(),p=q&&plots.find(x=>(x.name||"").toLowerCase().includes(q)||x.code.toLowerCase().includes(q));p?pick(p.id):toast("No plot matches")}}
 const l=userLoc(),hw=$("#hwx");
 if(l){const old=lg("plottag.wx"+(+l.lat).toFixed(2)+","+(+l.lng).toFixed(2)),nm=lg("plottag.pl"+l.lat.toFixed(2)+","+l.lng.toFixed(2))||"";hw.innerHTML=wxCard(old,old?nm:"Loading…");hw.onclick=()=>$("#dloc").click();
  wxFor(l.lat,l.lng).then(async w=>{const n=nm||await placeName(l);if(hw.isConnected)hw.innerHTML=wxCard(w,w?n:"Not available offline")})}
 else{hw.innerHTML=wxCard(null,"Tap to use your location");hw.onclick=()=>$("#dloc").click();if(!lg("plottag.askedloc")){ls("plottag.askedloc",1);$("#dloc").click()}}
 el.querySelectorAll("#hcrops [data-c]").forEach(b=>wiki(KB[b.dataset.c].wk||b.dataset.c).then(w=>{if(w.img)b.firstElementChild.style.backgroundImage=`url("${encodeURI(w.img)}")`}));
 if(role==="market")mktLoad().then(()=>{const h=$("#hmk");if(h)h.innerHTML=listings.filter(x=>x.status==="available").slice(0,10).map(x=>`<button class="pcard" data-k="market"><span class="ph" style="background-image:url('${esc(x.photo_url||PHOTOS[1])}')"></span><span class="pb"><b>${esc(x.crop)}</b><span>${x.qty_kg} kg · ${x.price_per_kg!=null?cur()+" "+x.price_per_kg+"/kg":"ask for price"}</span></span></button>`).join("")||`<p class="mute">${me.verified?"Nothing listed yet.":"Your account is waiting for approval."}</p>`;h&&h.querySelectorAll("[data-k]").forEach(b=>b.onclick=()=>view("market"))});
 if(role==="platform")sb.rpc("platform_stats").then(r=>{const st=r.data;if(st&&$("#hpl"))$("#hpl").innerHTML=[[st.users,"users"],[st.orgs,"farm spaces"],[st.plots,"plots"],[st.open_tickets,"open requests"]].map(k=>`<div class="card kpi"><b>${k[0]??0}</b><span>${k[1]}</span></div>`).join("")})}
function cropInfo(){} // replaced by the crop pages in js/features.js

/* ---- settings ---- */
function settingsV(){const t=lg("plottag.theme")||{},on=pushOn(),seg=(id,arr,val)=>`<div class="seg2" id="${id}">${arr.map(([v,l])=>`<button data-v="${v}" aria-pressed="${val===v}">${l}</button>`).join("")}</div>`;
 $("#v-settings").innerHTML=`<h2>Settings</h2>
 <div class="card" style="margin-bottom:14px"><h3>Profile</h3><div class="row" style="margin-bottom:12px">${avatar(72)}<label class="btn sm ghost" style="margin:0;cursor:pointer">Change photo<input id="sav" type="file" accept="image/*" hidden></label></div>
 <form class="f" id="spf">${fld("sn","Full name",`<input id="sn" value="${esc(me.full_name)}" required>`)}${fld("sp","Phone (with country code)",`<input id="sp" type="tel" value="${esc(me.phone||"")}">`)}${me.role==="market"?fld("sb","Business name",`<input id="sb" value="${esc(me.business||"")}">`,"full"):""}${fld("se","Email",`<input value="${esc(me.email)}" disabled>`)}${fld("sr","Role",`<input value="${esc(roleKey()==="platform"?"super admin":me.role)}${org?" · "+esc(org.name):""}" disabled>`)}<div class="full"><button class="btn">Save profile</button></div></form></div>
 <div class="card" style="margin-bottom:14px"><h3>Appearance</h3><p class="mute" style="margin:0 0 6px">Theme</p>${seg("smode",[["auto","Same as phone"],["light","White"],["dark","Black"]],t.mode||"auto")}
 <p class="mute" style="margin:14px 0 6px">Highlight colour</p><div class="row">${Object.entries(PAL).map(([n,v])=>`<button class="pal${(t.pal||"Meadow")===n?" on":""}" data-pal="${n}" style="background:${v}" aria-label="${n}"></button>`).join("")}</div>
 <p class="mute" style="margin:14px 0 6px">Text size</p>${seg("ssize",[["normal","Normal"],["large","Large"]],t.size||"normal")}
 <p class="mute" style="margin:14px 0 6px">Animations</p>${seg("smot",[["on","On"],["off","Off"]],t.motion||"on")}</div>
 <div class="card" style="margin-bottom:14px"><h3>Notifications</h3><p class="mute">Phone notifications are <b>${on?"on":"off"}</b>.</p><div class="row">${on?"":`<button class="btn sm" id="spush">Turn on</button>`}<button class="btn sm ghost" id="salerts">See my alerts</button></div></div>
 <div class="card" style="margin-bottom:14px"><h3>Language</h3><select id="slang" style="max-width:260px"><option>English</option><option disabled>siSwati (coming soon)</option></select></div>
 <div class="card" style="margin-bottom:14px"><h3>Security and data</h3><div class="row"><button class="btn sm ghost" id="spw">Change password</button>${me.org_id?`<button class="btn sm ghost" id="sexp">Export my records (CSV)</button>`:""}<button class="btn sm ghost" id="sdel">Request account deletion</button><button class="btn sm red" id="sout">Sign out</button></div></div>
 <div class="card"><h3>About</h3><p class="mute">PlotTag version ${APP_VERSION}. Weather by Open-Meteo. Crop photos from Wikipedia. Farm photos belong to their owners.</p>${contactLinks()?`<p>${contactLinks()}</p>`:""}<p class="mute"><a href="privacy.html">Privacy</a> · <a href="terms.html">Terms</a></p><div class="row">${deferredPrompt?`<button class="btn sm" id="sinst">Install the app</button>`:""}<button class="btn sm ghost" id="shelp">Help and support</button></div>${/iPhone|iPad/.test(navigator.userAgent)&&!deferredPrompt?`<p class="mute">To install on iPhone: tap Share, then Add to Home Screen.</p>`:""}</div>`;
 $("#spf").onsubmit=async e=>{e.preventDefault();if(!net)return toast("Go online to save");const r=await sb.rpc("update_my_profile",{n:$("#sn").value,ph:$("#sp").value,av:null,biz:$("#sb")?$("#sb").value:null});if(r.error)return toast(r.error.message);me.full_name=$("#sn").value;me.phone=$("#sp").value;if($("#sb"))me.business=$("#sb").value;toast("Profile saved");gate("app")};
 $("#sav").onchange=async e=>{const f=e.target.files[0];if(!f)return;if(!net)return toast("Go online to upload");try{const url=await uploadMedia(f,"plot-photos",400),r=await sb.rpc("update_my_profile",{n:me.full_name,ph:me.phone||"",av:url,biz:null});if(r.error)throw r.error;me.avatar_url=url;toast("Photo updated");settingsV()}catch(x){toast("Could not upload: "+x.message)}};
 const setT=p=>{ls("plottag.theme",{...(lg("plottag.theme")||{}),...p});applyTheme();settingsV()};
 document.querySelectorAll("[data-pal]").forEach(b=>b.onclick=()=>setT({pal:b.dataset.pal}));
 [["smode","mode"],["ssize","size"],["smot","motion"]].forEach(([id,k])=>document.querySelectorAll("#"+id+" button").forEach(b=>b.onclick=()=>setT({[k]:b.dataset.v})));
 if($("#spush"))$("#spush").onclick=async()=>{await enablePush();settingsV()};$("#salerts").onclick=()=>view("alerts");$("#spw").onclick=openPw;$("#sout").onclick=()=>sb.auth.signOut();
 $("#shelp").onclick=()=>{$("#help").showModal();helpMenu()};if($("#sinst"))$("#sinst").onclick=async()=>{deferredPrompt.prompt();await deferredPrompt.userChoice;deferredPrompt=null;settingsV()};if($("#sexp"))$("#sexp").onclick=()=>$("#csv").click();
 $("#sdel").onclick=async()=>{if(!confirm("Ask PlotTag to delete your account and data?"))return;const id=crypto.randomUUID(),t=await sb.from("tickets").insert({id,subject:"Delete my account",category:"app",route:"platform",org_id:me.org_id||null});if(t.error)return toast(t.error.message);await sb.from("ticket_messages").insert({ticket_id:id,sender_id:me.id,sender_role:"user",body:"Please delete my account and data."});toast("Request sent. A person will confirm with you.")}}

/* ---- market ---- */
let listings=[],orders=[];const cur=()=>(typeof settings==="object"&&settings.currency)||"SZL";
async function mktLoad(){const [l,o]=await Promise.all([sb.from("listings").select("*").order("created_at",{ascending:false}),sb.from("market_orders").select("*").order("created_at",{ascending:false})]);listings=l.data||[];orders=o.data||[];return l.error||o.error}
async function marketV(){const el=$("#v-market");el.innerHTML="<h2>Market</h2><p class='mute'>Loading…</p>";if(typeof billLoad==="function"&&!settings.currency)try{await billLoad()}catch(e){}
 const er=await mktLoad();if(er){el.innerHTML=`<h2>Market</h2><div class="note bad">${esc(er.message)}</div>`;return}
 if(me.role==="market")buyerV(el);else if(roleKey()==="platform")platMarketV(el);else sellerV(el)}
const stat=s=>`<span class="pill${s==="declined"||s==="cancelled"?" off":s==="open"?" pend":""}">${esc(s)}</span>`;
const callBtns=ph=>ph?`<a class="btn sm" href="tel:${esc(ph)}">Call</a> <a class="btn sm ghost" target="_blank" rel="noopener" href="https://wa.me/${digits(ph)}">WhatsApp</a>`:"";
function buyerV(el){const av=listings.filter(x=>x.status==="available");
 el.innerHTML=`<h2>Market</h2><p class="lead">Produce farms have ready to sell, and requests you have made.</p>${me.verified?"":`<div class="note">Your buyer account is waiting for approval by the PlotTag team. You will get an alert when it is approved.</div>`}
 <div class="sech"><h3>Available now</h3></div><div class="mgrid">${av.map(x=>`<div class="lcard"><img src="${esc(x.photo_url||PHOTOS[1])}" alt="${esc(x.crop)}"><div><b style="font-size:18px">${esc(x.crop)}</b><span class="mute">${esc(x.org_name||"")} · ${x.qty_kg} kg · ${x.price_per_kg!=null?cur()+" "+x.price_per_kg+"/kg":"ask for price"}</span><span class="mute">From ${esc(x.available_from)}${x.note?" · "+esc(x.note):""}</span><div class="row">${x.plot_id?`<button class="btn sm ghost" data-tr="${x.plot_id}">Traceability</button>`:""}<button class="btn sm" data-rq="${x.id}">Request</button></div></div></div>`).join("")||`<p class="mute">${me.verified?"Nothing is listed right now. Post a demand below and farms will see it.":"Listings appear after approval."}</p>`}</div>
 ${me.verified?`<form class="card f" id="df" style="margin-bottom:18px"><h3 class="full">Post a demand (all farms can see it)</h3>${fld("dc","Crop",`<select id="dc">${opts(CROPS.concat("Other"))}</select>`)}${fld("dq","Quantity (kg)",`<input id="dq" type="number" min="1" required>`)}${fld("dp","Price you offer per kg",`<input id="dp" type="number" min="0" step="any">`)}${fld("dn","Needed by",`<input id="dn" type="date">`)}${fld("dm","Message",`<input id="dm">`,"full")}<div class="full"><button class="btn">Post demand</button></div></form>`:""}
 <div class="sech"><h3>My requests</h3></div>${orders.map(o=>`<div class="card" style="margin-bottom:8px"><b>${esc(o.crop)}</b> · ${o.qty_kg} kg ${o.price_offer!=null?"· offer "+cur()+" "+o.price_offer:""} ${stat(o.status)}<div class="mute">${o.org_id?"Sent to a farm":"Open demand"}${o.needed_by?" · needed by "+esc(o.needed_by):""}</div>${o.reply?`<div class="note">${esc(o.reply)}</div>`:""}${["open","accepted"].includes(o.status)?`<button class="btn sm ghost" data-cx="${o.id}" style="margin-top:6px">Cancel</button>`:""}</div>`).join("")||`<p class="mute">No requests yet.</p>`}`;
 el.querySelectorAll("[data-tr]").forEach(b=>b.onclick=async()=>{const r=await sb.rpc("public_plot",{pid:b.dataset.tr});if(r.error||!r.data)return toast("No records available");$("#vdb").innerHTML=visitHtml(r.data);$("#vdlg").showModal()});
 el.querySelectorAll("[data-rq]").forEach(b=>b.onclick=()=>{const x=listings.find(l=>l.id===b.dataset.rq);$("#help").innerHTML=hx("Request "+esc(x.crop))+`<p class="mute">${esc(x.org_name||"")} has ${x.qty_kg} kg available.</p><form class="f" id="rf2">${fld("rq","Quantity (kg)",`<input id="rq" type="number" min="1" max="${x.qty_kg}" required>`)}${fld("rp","Your price per kg",`<input id="rp" type="number" min="0" step="any" value="${x.price_per_kg??""}">`)}${fld("rn","Needed by",`<input id="rn" type="date">`)}${fld("rm","Message",`<input id="rm">`,"full")}<div class="full"><button class="btn">Send request</button></div></form>`;bindHx();$("#help").showModal();
  $("#rf2").onsubmit=async e=>{e.preventDefault();const r=await sb.from("market_orders").insert({listing_id:x.id,org_id:x.org_id,crop:x.crop,qty_kg:+$("#rq").value,price_offer:$("#rp").value?+$("#rp").value:null,needed_by:$("#rn").value||null,message:$("#rm").value});if(r.error)return toast(r.error.message);$("#help").close();toast("Request sent");marketV()}});
 if($("#df"))$("#df").onsubmit=async e=>{e.preventDefault();const r=await sb.from("market_orders").insert({crop:$("#dc").value,qty_kg:+$("#dq").value,price_offer:$("#dp").value?+$("#dp").value:null,needed_by:$("#dn").value||null,message:$("#dm").value});if(r.error)return toast(r.error.message);toast("Demand posted");marketV()};
 el.querySelectorAll("[data-cx]").forEach(b=>b.onclick=async()=>{const r=await sb.rpc("cancel_order",{oid:b.dataset.cx});toast(r.error?r.error.message:"Cancelled");marketV()})}
function sellerV(el){const ad=admin(),open=orders.filter(o=>["open","accepted"].includes(o.status)),need={},have={};
 open.forEach(o=>need[o.crop]=(need[o.crop]||0)+Number(o.qty_kg));listings.filter(l=>l.status==="available").forEach(l=>have[l.crop]=(have[l.crop]||0)+Number(l.qty_kg));
 const crops=[...new Set(Object.keys(need).concat(Object.keys(have)))];
 el.innerHTML=`<h2>Market</h2><p class="lead">What buyers need, what you have listed, and requests waiting for your answer.</p>
 <div class="card" style="margin-bottom:16px"><h3>Demand and supply (kg)</h3><div class="tbl"><table><tr><th>Crop</th><th>Buyers want</th><th>You have listed</th><th>Gap</th></tr>${crops.map(c=>{const g=(need[c]||0)-(have[c]||0);return `<tr><td>${esc(c)}</td><td>${need[c]||0}</td><td>${have[c]||0}</td><td><b style="color:${g>0?"var(--bad)":"var(--leaf)"}">${g>0?"short "+g:"covered"}</b></td></tr>`}).join("")||`<tr><td colspan="4" class="mute">No buyer activity yet.</td></tr>`}</table></div></div>
 <div class="sech"><h3>Buyer requests</h3></div>${orders.map(o=>`<div class="card" style="margin-bottom:8px"><b>${esc(o.buyer_name||"Buyer")}</b> wants <b>${o.qty_kg} kg ${esc(o.crop)}</b> ${o.price_offer!=null?"at "+cur()+" "+o.price_offer+"/kg":""} ${stat(o.status)}<div class="mute">${o.org_id?"Sent to you":"Open demand"}${o.needed_by?" · needed by "+esc(o.needed_by):""}${o.message?" · "+esc(o.message):""}</div><div class="row" style="margin-top:8px">${callBtns(o.buyer_phone)}${ad&&["open","accepted"].includes(o.status)?`${o.status==="open"?`<button class="btn sm" data-ro="${o.id}|accepted">Accept</button><button class="btn sm ghost" data-ro="${o.id}|declined">Decline</button>`:""}<button class="btn sm ghost" data-ro="${o.id}|fulfilled">Mark delivered</button>`:""}</div></div>`).join("")||`<p class="mute">No requests yet.</p>`}
 <div class="sech"><h3>Your listings</h3></div><div class="mgrid">${listings.map(x=>`<div class="lcard"><img src="${esc(x.photo_url||PHOTOS[1])}" alt="${esc(x.crop)}"><div><b style="font-size:18px">${esc(x.crop)}</b><span class="mute">${x.qty_kg} kg · ${x.price_per_kg!=null?cur()+" "+x.price_per_kg+"/kg":"no price"}</span>${ad?`<div class="row"><select data-ls="${x.id}" style="width:auto">${opts(["available","reserved","sold"],x.status)}</select><button class="btn sm red" data-ld="${x.id}">Delete</button></div>`:stat(x.status)}</div></div>`).join("")||`<p class="mute">Nothing listed yet.</p>`}</div>
 ${ad?`<form class="card f" id="lf" style="margin-top:6px"><h3 class="full">List produce for sale</h3>${fld("lc","Crop",`<select id="lc">${opts(CROPS.concat("Other"))}</select>`)}${fld("lq","Quantity (kg)",`<input id="lq" type="number" min="1" required>`)}${fld("lp","Price per kg",`<input id="lp" type="number" min="0" step="any">`)}${fld("ld","Available from",`<input id="ld" type="date" value="${today()}">`)}${fld("lpl","From plot (shows its records to buyers)",`<select id="lpl"><option value="">None</option>${opts(plots.map(p=>[p.id,p.name||p.code]))}</select>`,"full")}${fld("ln","Note",`<input id="ln">`,"full")}<div class="full"><button class="btn">Publish listing</button></div></form>`:""}`;
 el.querySelectorAll("[data-ro]").forEach(b=>b.onclick=async()=>{const[id,st]=b.dataset.ro.split("|"),rp=st==="fulfilled"?"":prompt("Message to the buyer (optional, e.g. when and where to collect):")||"";const r=await sb.rpc("respond_order",{oid:id,new_status:st,reply_text:rp});toast(r.error?r.error.message:"Updated");marketV()});
 el.querySelectorAll("[data-ls]").forEach(x=>x.onchange=async()=>{const r=await sb.from("listings").update({status:x.value}).eq("id",x.dataset.ls);toast(r.error?r.error.message:"Updated");marketV()});
 el.querySelectorAll("[data-ld]").forEach(b=>b.onclick=async()=>{if(!confirm("Delete this listing?"))return;const r=await sb.from("listings").delete().eq("id",b.dataset.ld);toast(r.error?r.error.message:"Deleted");marketV()});
 if($("#lf"))$("#lf").onsubmit=async e=>{e.preventDefault();const r=await sb.from("listings").insert({crop:$("#lc").value,qty_kg:+$("#lq").value,price_per_kg:$("#lp").value?+$("#lp").value:null,available_from:$("#ld").value,plot_id:$("#lpl").value||null,note:$("#ln").value});if(r.error)return toast(r.error.message);toast("Listed");marketV()}}
async function platMarketV(el){const u=await sb.rpc("platform_users"),buyers=(u.data||[]).filter(x=>x.role==="market");
 el.innerHTML=`<h2>Market</h2><p class="lead">Approve buyers, and see what is listed and requested across all farms.</p>
 <div class="card" style="margin-bottom:16px"><h3>Buyers (${buyers.length})</h3><div class="tbl"><table><tr><th>Business</th><th>Name</th><th>Email</th><th>Phone</th><th>Status</th><th></th></tr>${buyers.map(x=>`<tr><td>${esc(x.business||"")}</td><td>${esc(x.full_name)}</td><td>${esc(x.email)}</td><td>${esc(x.phone||"")}</td><td>${x.verified?"approved":"pending"}</td><td><button class="btn sm ${x.verified?"ghost":""}" data-vf="${x.id}|${!x.verified}">${x.verified?"Pause":"Approve"}</button></td></tr>`).join("")||`<tr><td colspan="6" class="mute">No buyers yet.</td></tr>`}</table></div></div>
 <div class="two"><div class="card"><h3>Listings (${listings.length})</h3>${listings.slice(0,15).map(x=>`<div class="note">${esc(x.org_name||"")}: ${esc(x.crop)} ${x.qty_kg} kg · ${esc(x.status)}</div>`).join("")||`<p class="mute">None.</p>`}</div>
 <div class="card"><h3>Buyer requests (${orders.length})</h3>${orders.slice(0,15).map(o=>`<div class="note">${esc(o.buyer_name||"")}: ${esc(o.crop)} ${o.qty_kg} kg · ${esc(o.status)}</div>`).join("")||`<p class="mute">None.</p>`}</div></div>`;
 el.querySelectorAll("[data-vf]").forEach(b=>b.onclick=async()=>{const[id,v]=b.dataset.vf.split("|");const r=await sb.rpc("platform_set_verified",{uid:id,v:v==="true"});toast(r.error?r.error.message:"Updated");marketV()})}

Object.assign(ICON,{plus:'<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>',qr:'<path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3z"/><path d="M14 14h3v3h-3zM20 14v3M14 20h3M20 20h1"/>',scan:'<path d="M4 8V5a1 1 0 011-1h3M16 4h3a1 1 0 011 1v3M20 16v3a1 1 0 01-1 1h-3M8 20H5a1 1 0 01-1-1v-3"/><path d="M4 12h16"/>',help:'<circle cx="12" cy="12" r="9"/><path d="M9.500 9.500a2.500 2.500 0 015 .500c0 1.500-2.500 2-2.500 3.500"/><path d="M12 17h.01"/>',phone:'<path d="M5 4h4l2 5-2.500 1.500a11 11 0 005 5L15 13l5 2v4a2 2 0 01-2 2A16 16 0 013 6a2 2 0 012-2z"/>',mega:'<path d="M3 11v2a1 1 0 001 1h2l7 4V6L6 10H4a1 1 0 00-1 1z"/><path d="M17 9a4 4 0 010 6"/>'});
const TILEI={add:"plus",scan:"scan",plots:"leaf",help:"help",inbox:"inbox",notes:"mega",ext:"phone",market:"store",team:"users",qrall:"qr",alerts:"bell",settings:"user",plat:"shield"};

/* ================= v8: super admin console, support desk, support team ================= */
NAV.agent=[["home","Home","home"],["inbox","Support desk","inbox"],["notes","Notices","bell"],["settings","Profile","user"]];
const CANNED_DEF=["Thanks for contacting PlotTag. We are looking into this and will reply shortly.","Please send a photo of the problem and tell us the crop and plot name.","Please follow the product label and wait for the safe-harvest days before harvesting.","Your account is fixed. Please sign out and sign in again.","I have set a temporary password for you. Sign in with it, then change it in Settings."];
const canned=()=>{const m=lg("plottag.canned");if(m&&m.length)return m;return settings.canned_replies?settings.canned_replies.split("\n").map(x=>x.trim()).filter(Boolean):CANNED_DEF};
const quickSel=()=>`<select id="qr" style="margin-bottom:8px"><option value="">Quick reply…</option>${canned().map(c=>`<option>${esc(c)}</option>`).join("")}</select>`;
async function loadSettings(){const r=await sb.from("app_settings").select("*");if(!r.error){settings=Object.fromEntries(r.data.map(x=>[x.key,x.value]));settings._l="1"}}
const rq=async(p,ok)=>{const r=await p;if(r.error){toast(r.error.message);return false}if(ok)toast(ok);return true};
const homeV0=homeV;homeV=function(){homeV0();if(roleKey()==="agent"&&$("#hpl")){const t=tickets.filter(x=>x.route==="platform");$("#hpl").innerHTML=[[t.filter(x=>x.status==="open").length,"waiting"],[t.filter(x=>x.assigned_to===me.id&&x.status!=="resolved").length,"yours"],[t.filter(x=>x.status==="resolved").length,"resolved"]].map(k=>`<div class="card kpi"><b>${k[0]}</b><span>${k[1]}</span></div>`).join("")}};

/* ---- support desk (agents, officers and the super admin) ---- */
const ageT=d=>{const h=Math.max(0,Math.floor((Date.now()-new Date(d))/36e5));return h<48?h+"h":Math.floor(h/24)+"d"};
function ticketRow(t){return `<div class="card" style="margin-bottom:8px"><div class="row" style="justify-content:space-between"><b>${esc(t.subject)}</b><span>${stat(t.status)} <span class="mute">${ageT(t.created_at)}</span></span></div>
 <div class="mute">${esc(t.by_name||"")}${t.by_email?" · "+esc(t.by_email):""} · ${esc(t.category)} · ${{org:"farm space",ext:"extension",platform:"PlotTag"}[t.route]}${t.assigned_to===me.id?" · yours":t.assigned_to?" · taken":""}</div>
 <div class="row" style="margin-top:8px"><button class="btn sm" data-ti="${t.id}">Open and reply</button>${t.status!=="resolved"&&t.assigned_to!==me.id?`<button class="btn sm ghost" data-tk="${t.id}">Take</button>`:""}${callBtns(t.by_phone)}${/delete my account/i.test(t.subject)&&me.platform?`<button class="btn sm red" data-da="${t.id}">Delete account</button>`:""}</div></div>`}
function bindTickets(root,after){root.querySelectorAll("[data-ti]").forEach(b=>b.onclick=()=>openThread(b.dataset.ti));
 root.querySelectorAll("[data-tk]").forEach(b=>b.onclick=async()=>{if(await rq(sb.from("tickets").update({assigned_to:me.id,status:"assigned"}).eq("id",b.dataset.tk),"Taken")){await extra();after()}});
 root.querySelectorAll("[data-da]").forEach(b=>b.onclick=async()=>{const t=tickets.find(x=>x.id===b.dataset.da);if(!t||!confirm("Delete the account of "+(t.by_name||t.by_email||"this person")+"? This cannot be undone."))return;if(await rq(sb.rpc("platform_remove_user",{uid:t.created_by,wipe:false}),"Account deleted")){await extra();after()}})}
let inbF={s:"active",scope:"all"};
async function inboxV(){const el=$("#v-inbox");el.innerHTML="<h2>Support desk</h2><p class='mute'>Loading…</p>";await extra();if(!settings._l)await loadSettings();
 let L=tickets.filter(t=>t.created_by!==me.id);if(!me.platform&&!me.agent)L=L.filter(t=>t.route!=="platform");
 if(me.platform){if(inbF.scope==="platform")L=L.filter(t=>t.route==="platform");else if(inbF.scope==="org")L=L.filter(t=>t.route!=="platform")}
 const F={active:t=>t.status!=="resolved",new:t=>t.status==="open",mine:t=>t.assigned_to===me.id&&t.status!=="resolved",resolved:t=>t.status==="resolved"};L=L.filter(F[inbF.s]||F.active);
 L.sort((a,b)=>inbF.s==="resolved"?b.created_at.localeCompare(a.created_at):a.created_at.localeCompare(b.created_at));
 const seg=(id,arr,v)=>`<div class="seg2" id="${id}">${arr.map(([k,l])=>`<button data-v="${k}" aria-pressed="${v===k}">${l}</button>`).join("")}</div>`;
 el.innerHTML=`<h2>Support desk</h2><p class="lead">${me.platform||me.agent?"Questions and problems sent to PlotTag, and (for the super admin) to farm spaces.":"Requests from farmers in your space. Take a case and reply, or escalate it to PlotTag support if it is beyond you."}</p>
 <div class="row" style="margin-bottom:12px">${seg("f1",[["active","Active"],["new","Unassigned"],["mine","Mine"],["resolved","Resolved"]],inbF.s)}${me.platform?seg("f2",[["all","All"],["platform","PlotTag"],["org","Farm spaces"]],inbF.scope):""}</div>
 ${L.map(ticketRow).join("")||`<p class="mute">Nothing here.</p>`}`;
 el.querySelectorAll("#f1 button").forEach(b=>b.onclick=()=>{inbF.s=b.dataset.v;inboxV()});el.querySelectorAll("#f2 button").forEach(b=>b.onclick=()=>{inbF.scope=b.dataset.v;inboxV()});bindTickets(el,inboxV)}

/* ---- super admin console ---- */
let platTab="over",pd={};
const PT=[["over","Overview"],["req","Requests"],["users","Users"],["spaces","Spaces"],["team","Support team"],["money","Billing"],["set","Settings"],["log","Activity"],["learn","Learning"]];
let platQ=Promise.resolve();function platV(tab){platQ=platQ.then(()=>platV1(tab)).catch(()=>{});return platQ}
async function platV1(tab){if(tab)platTab=tab;const el=$("#v-plat");
 el.innerHTML=`<h2>Super admin</h2><p class="lead">Run the whole app from here. You do not need Supabase for day-to-day work.</p><div class="seg2" style="flex-wrap:wrap;border-radius:20px;margin-bottom:16px">${PT.map(([k,l])=>`<button data-pt="${k}" aria-pressed="${platTab===k}">${l}</button>`).join("")}</div><div id="pb"><p class="mute">Loading…</p></div>`;
 el.querySelectorAll("[data-pt]").forEach(b=>b.onclick=()=>platV(b.dataset.pt));
 const fn={over:pOver,req:pReq,users:pUsers,spaces:pSpaces,team:pTeam,money:pMoney,set:pSet,log:pLog,learn:pLearn}[platTab];
 try{await fn($("#pb"))}catch(e){$("#pb").innerHTML=`<div class="note bad">${esc(e.message||e)}<br>If this mentions a missing function, run supabase/sql/07_super_admin_console.sql.</div>`}}
async function pOver(b){const [s,a,u]=await Promise.all([sb.rpc("platform_stats"),sb.from("audit_log").select("*").order("created_at",{ascending:false}).limit(8),sb.rpc("platform_users")]);if(s.error)throw s.error;const st=s.data,us=(u.data||[]).slice(0,8);
 b.innerHTML=`<div class="kpis">${[[st.users,"people"],[st.orgs,"farm spaces"],[st.plots,"plots"],[st.records,"records"],[st.open_tickets,"open requests"],[st.unassigned,"unassigned"],[st.pending_buyers,"buyers to approve"],[st.pending_payments,"payments to confirm"],[st.new_7d,"new this week"],[st.suspended,"suspended"]].map(k=>`<div class="card kpi"><b>${k[0]??0}</b><span>${k[1]}</span></div>`).join("")}</div>
 <div class="two"><div class="card"><h3>Newest people</h3>${us.map(x=>`<div class="note">${esc(x.full_name)} · ${esc(x.role)} · ${String(x.created_at).slice(0,10)}</div>`).join("")}</div>
 <div class="card"><h3>Recent admin activity</h3>${(a.data||[]).map(x=>`<div class="note">${esc(x.actor_name||"")} ${esc(x.action)} ${esc(x.target||"")} <span class="mute">${new Date(x.created_at).toLocaleString()}</span></div>`).join("")||`<p class="mute">Nothing yet.</p>`}</div></div>
 <form class="card f" id="qn" style="margin-top:16px"><h3 class="full">Send a notice to everyone</h3>${fld("qt","Title",`<input id="qt" required>`,"full")}${fld("qb","Message",`<input id="qb" required>`,"full")}<div class="full"><button class="btn">Send notice and push alert</button></div></form>`;
 $("#qn").onsubmit=async e=>{e.preventDefault();if(await rq(sb.from("notices").insert({title:$("#qt").value,body:$("#qb").value,org_id:null}),"Notice sent to everyone")){await extra();platV("over")}}}
async function pReq(b){await extra();const [u,iv]=await Promise.all([sb.rpc("platform_users"),sb.from("invoices").select("*").eq("status","submitted").order("created_at")]);
 const act=tickets.filter(t=>t.status!=="resolved"&&t.created_by!==me.id).sort((a,c)=>a.created_at.localeCompare(c.created_at)),buyers=(u.data||[]).filter(x=>x.role==="market"&&!x.verified),inv=iv.data||[];
 b.innerHTML=`<div class="sech"><h3>Support requests (${act.length})</h3></div>${act.map(ticketRow).join("")||`<p class="mute">Nothing waiting.</p>`}
 <div class="sech"><h3>Buyers to approve (${buyers.length})</h3></div>${buyers.map(x=>`<div class="card" style="margin-bottom:8px"><b>${esc(x.business||x.full_name)}</b> · ${esc(x.email)} · ${esc(x.phone||"")}<div class="row" style="margin-top:8px"><button class="btn sm" data-ap="${x.id}">Approve</button><button class="btn sm red" data-rj="${x.id}">Remove</button>${callBtns(x.phone)}</div></div>`).join("")||`<p class="mute">None.</p>`}
 <div class="sech"><h3>Payments to confirm (${inv.length})</h3></div>${inv.map(v=>`<div class="card" style="margin-bottom:8px"><b>${esc(v.reference)}</b> · ${esc(v.plan)} · ${esc(v.currency)} ${v.amount} · transaction <b>${esc(v.payer_ref||"")}</b><div class="row" style="margin-top:8px"><button class="btn sm" data-ci="${v.id}">Confirm paid</button><button class="btn sm ghost" data-ri="${v.id}">Reject</button></div></div>`).join("")||`<p class="mute">None.</p>`}`;
 const again=()=>platV("req");bindTickets(b,again);
 b.querySelectorAll("[data-ap]").forEach(x=>x.onclick=async()=>{if(await rq(sb.rpc("platform_set_verified",{uid:x.dataset.ap,v:true}),"Buyer approved"))again()});
 b.querySelectorAll("[data-rj]").forEach(x=>x.onclick=async()=>{if(confirm("Remove this buyer account?")&&await rq(sb.rpc("platform_remove_user",{uid:x.dataset.rj,wipe:true}),"Removed"))again()});
 b.querySelectorAll("[data-ci]").forEach(x=>x.onclick=async()=>{if(await rq(sb.rpc("platform_confirm_invoice",{inv:x.dataset.ci,ok:true}),"Payment confirmed"))again()});
 b.querySelectorAll("[data-ri]").forEach(x=>x.onclick=async()=>{if(await rq(sb.rpc("platform_confirm_invoice",{inv:x.dataset.ri,ok:false}),"Payment rejected"))again()})}
async function pUsers(b){const [u,o]=await Promise.all([sb.rpc("platform_users"),sb.rpc("platform_orgs")]);if(u.error)throw u.error;pd.users=u.data;pd.orgs=o.data||[];
 const draw=()=>{const q=($("#uq").value||"").toLowerCase(),r=$("#urf").value,L=pd.users.filter(x=>(!r||x.role===r)&&(!q||[x.full_name,x.email,x.phone,x.org_name,x.business].join(" ").toLowerCase().includes(q)));
  $("#ut").innerHTML=`<tr><th>Name</th><th>Email</th><th>Phone</th><th>Space</th><th>Role</th><th>Joined</th><th>Last sign-in</th><th></th></tr>`+L.map(x=>`<tr><td>${esc(x.full_name)}${x.suspended?` <span class="pill off">suspended</span>`:""}</td><td>${esc(x.email)}</td><td>${esc(x.phone||"")}</td><td>${esc(x.org_name||"–")}</td><td>${esc(x.role)}${x.role==="market"?(x.verified?" (approved)":" (pending)"):""}</td><td>${String(x.created_at).slice(0,10)}</td><td>${x.last_sign_in?String(x.last_sign_in).slice(0,10):"–"}</td><td><button class="btn sm" data-mu="${x.id}">Manage</button></td></tr>`).join("");
  $("#uc").textContent=L.length+" of "+pd.users.length+" people";$("#ut").querySelectorAll("[data-mu]").forEach(bt=>bt.onclick=()=>manageUser(bt.dataset.mu))};
 b.innerHTML=`<div class="row" style="margin-bottom:10px"><input id="uq" placeholder="Search name, email, phone or space" style="max-width:320px"><select id="urf" style="width:auto"><option value="">All roles</option>${["farmer","officer","admin","market"].map(r=>`<option>${r}</option>`).join("")}</select><button class="btn sm ghost" id="uexp">Export CSV</button><span class="mute" id="uc"></span></div><div class="card"><div class="tbl"><table id="ut"></table></div></div>`;
 $("#uq").oninput=draw;$("#urf").onchange=draw;draw();
 $("#uexp").onclick=()=>{const q=v=>'"'+String(v??"").replace(/"/g,'""')+'"',csv=["name,email,phone,space,role,joined,last_sign_in"].concat(pd.users.map(x=>[x.full_name,x.email,x.phone,x.org_name,x.role,String(x.created_at).slice(0,10),x.last_sign_in?String(x.last_sign_in).slice(0,10):""].map(q).join(","))).join("\n");saveFile("plottag-people.csv",new Blob([csv],{type:"text/csv"}))}}
async function manageUser(id){const u=pd.users.find(x=>x.id===id);if(!u)return;const st=(await sb.rpc("platform_user_stats",{uid:id})).data||{},d=$("#udlg"),farm=u.role!=="market",curOrg=(pd.orgs.find(o=>o.name===u.org_name)||{}).id||"";
 d.innerHTML=`<div class="row" style="justify-content:space-between"><h3 style="margin:0">${esc(u.full_name)}</h3><button class="btn sm ghost" id="ux">Close</button></div>
 <p class="mute">${esc(u.email)} · joined ${String(u.created_at).slice(0,10)} · last sign-in ${u.last_sign_in?String(u.last_sign_in).slice(0,10):"never"}<br>${st.plots??0} plots · ${st.records??0} records${u.suspended?" · <b>suspended</b>":""}</p>
 <form class="f" id="uf">${fld("un","Full name",`<input id="un" value="${esc(u.full_name)}" required>`)}${fld("up","Phone",`<input id="up" value="${esc(u.phone||"")}">`)}${farm?fld("us","Farm space",`<select id="us"><option value="">No space</option>${opts(pd.orgs.map(o=>[o.id,o.name]),curOrg)}</select>`)+fld("ur","Role in the space",`<select id="ur">${opts(["farmer","officer","admin"],["farmer","officer","admin"].includes(u.role)?u.role:"farmer")}</select>`):""}<div class="full"><button class="btn">Save changes</button></div></form>
 <div class="row" style="margin-top:12px"><button class="btn sm ghost" id="upw">Set temporary password</button><button class="btn sm ghost" id="uem">Email reset link</button><button class="btn sm ghost" id="usu">${u.suspended?"Unsuspend":"Suspend"}</button>${callBtns(u.phone)}</div>
 <div class="note bad" style="margin-top:14px"><b>Delete account</b><p class="mute" style="margin:4px 0 8px">Removes the login and profile. Their records and plots stay unless you tick the box.</p><label class="row" style="margin:0 0 8px;gap:8px"><input type="checkbox" id="uw" style="width:auto"> Also delete their plots, records and listings</label><button class="btn sm red" id="udel">Delete account</button></div>`;
 d.showModal();$("#ux").onclick=()=>d.close();const done=()=>{d.close();platV("users")};
 $("#uf").onsubmit=async e=>{e.preventDefault();if(!await rq(sb.rpc("platform_update_profile",{uid:id,n:$("#un").value,ph:$("#up").value})))return;
  if(farm){const so=$("#us").value,rl=$("#ur").value;if(so!==curOrg||(so&&rl!==u.role)){if(!await rq(sb.rpc("platform_move_user",{uid:id,oid:so||null,new_role:rl})))return}}toast("Saved");done()};
 $("#upw").onclick=async()=>{const pw=prompt("Type a temporary password (at least 8 characters). Tell the person, and ask them to change it.");if(!pw)return;if(pw.length<8)return toast("Use at least 8 characters");const r=await sb.functions.invoke("admin-reset",{body:{uid:id,password:pw}});toast(r.error||(r.data&&r.data.error)?((r.data&&r.data.error)||r.error.message):"Password changed")};
 $("#uem").onclick=async()=>{const r=await sb.auth.resetPasswordForEmail(u.email,{redirectTo:SITE});toast(r.error?r.error.message:"Reset link emailed")};
 $("#usu").onclick=async()=>{if(await rq(sb.rpc("platform_suspend_user",{uid:id,s:!u.suspended}),u.suspended?"Unsuspended":"Suspended. They can no longer sign in."))done()};
 $("#udel").onclick=async()=>{if(!confirm("Delete the account of "+u.full_name+"? This cannot be undone."))return;if(await rq(sb.rpc("platform_remove_user",{uid:id,wipe:$("#uw").checked}),"Account deleted"))done()}}
async function pSpaces(b){const o=await sb.rpc("platform_orgs");if(o.error)throw o.error;pd.orgs=o.data;
 b.innerHTML=o.data.map(r=>`<div class="card" data-o="${r.id}" data-n="${esc(r.name)}" style="margin-bottom:12px"><div class="row" style="justify-content:space-between"><h3 style="margin:0">${esc(r.name)}</h3><span class="mute">${r.members} people · ${r.plots} plots · ${r.records} records · created ${String(r.created_at).slice(0,10)}</span></div><p class="mute" style="margin:6px 0 10px">Invite code: <b>${esc(r.join_code||"")}</b></p>
 <div class="row"><select class="bp" style="width:auto">${opts(["free","basic","pro","enterprise"],r.plan)}</select><select class="bs" style="width:auto">${opts(["trial","active","past_due","cancelled"],r.billing_status)}</select><input class="bt" type="date" value="${r.trial_ends||""}" style="width:auto"><button class="btn sm" data-bs>Save plan</button></div>
 <div class="row" style="margin-top:10px"><button class="btn sm ghost" data-mb>People</button><button class="btn sm ghost" data-rn>Rename</button><button class="btn sm ghost" data-nc>New invite code</button><button class="btn sm red" data-dl>Delete space</button></div></div>`).join("")||`<p class="mute">No spaces yet.</p>`;
 const again=()=>platV("spaces"),row=x=>x.closest("[data-o]");
 b.querySelectorAll("[data-bs]").forEach(x=>x.onclick=async()=>{const tr=row(x);if(await rq(sb.rpc("platform_set_billing",{o_id:tr.dataset.o,new_plan:tr.querySelector(".bp").value,new_status:tr.querySelector(".bs").value,new_trial:tr.querySelector(".bt").value||null}),"Saved"))again()});
 b.querySelectorAll("[data-rn]").forEach(x=>x.onclick=async()=>{const tr=row(x),n=prompt("New name for this space:",tr.dataset.n);if(n&&await rq(sb.rpc("platform_rename_org",{oid:tr.dataset.o,new_name:n}),"Renamed"))again()});
 b.querySelectorAll("[data-nc]").forEach(x=>x.onclick=async()=>{if(await rq(sb.rpc("platform_new_code",{oid:row(x).dataset.o}),"New invite code made"))again()});
 b.querySelectorAll("[data-dl]").forEach(x=>x.onclick=async()=>{const tr=row(x);if(!confirm("Delete the space "+tr.dataset.n+" with ALL its plots, records and listings? This cannot be undone."))return;if(await rq(sb.rpc("platform_delete_org",{oid:tr.dataset.o}),"Space deleted"))again()});
 b.querySelectorAll("[data-mb]").forEach(x=>x.onclick=async()=>{const oid=row(x).dataset.o,u=await sb.rpc("platform_users");pd.users=u.data||[];const L=pd.users.filter(p=>p.org_name===pd.orgs.find(q=>q.id===oid).name);
  $("#udlg").innerHTML=`<div class="row" style="justify-content:space-between"><h3 style="margin:0">People in this space</h3><button class="btn sm ghost" id="ux">Close</button></div>`+(L.map(p=>`<div class="note">${esc(p.full_name)} · ${esc(p.role)} · ${esc(p.email)} <button class="btn sm" data-mu="${p.id}" style="margin-left:6px">Manage</button></div>`).join("")||`<p class="mute">Nobody yet.</p>`);$("#udlg").showModal();$("#ux").onclick=()=>$("#udlg").close();$("#udlg").querySelectorAll("[data-mu]").forEach(m=>m.onclick=()=>{$("#udlg").close();manageUser(m.dataset.mu)})})}
async function pTeam(b){const [a,g]=await Promise.all([sb.rpc("platform_agents"),sb.from("global_contacts").select("*").order("name")]);if(a.error)throw a.error;await loadSettings();
 b.innerHTML=`<div class="card" style="margin-bottom:16px"><h3>Support desk team</h3><p class="mute">People you add can read and answer PlotTag support requests. They cannot see billing or settings, or manage users. They must have an account already.</p>${(a.data||[]).map(x=>`<div class="note">${esc(x.full_name)} · ${esc(x.email)} · ${x.open_cases} open cases <button class="btn sm red" data-ra="${x.user_id}" style="margin-left:8px">Remove</button></div>`).join("")||`<p class="mute">Only you so far.</p>`}
 <form class="row" id="af2" style="margin-top:10px"><input id="ae2" type="email" placeholder="Their email" required style="flex:1;min-width:200px"><button class="btn">Add to support team</button></form><p><button class="btn sm ghost" id="gosd">Open the support desk</button></p></div>
 <div class="card" style="margin-bottom:16px"><h3>Quick replies</h3><p class="mute">One reply per line. Everyone on the desk gets these as a drop-down when answering.</p><textarea id="cr" rows="7">${esc(canned().join("\n"))}</textarea><p><button class="btn sm" id="crs">Save quick replies</button></p></div>
 <div class="card"><h3>Help lines everyone sees</h3><div class="two">${(g.data||[]).map(c=>`<div class="card"><b>${esc(c.name)}</b><div class="mute">${esc([c.specialty,c.area].filter(Boolean).join(" · "))}</div><p class="row" style="margin:8px 0 0"><a class="btn sm" href="tel:${esc(c.phone)}">${esc(c.phone)}</a><button class="btn sm red" data-gx="${c.id}">Remove</button></p></div>`).join("")}</div>
 <form class="f" id="gf" style="margin-top:12px">${fld("gn","Name or office",`<input id="gn" required>`)}${fld("gs","Speciality",`<input id="gs">`)}${fld("gp","Phone",`<input id="gp" type="tel" required>`)}${fld("ga","Area",`<input id="ga">`)}<div class="full"><button class="btn">Add help line</button></div></form></div>`;
 const again=()=>platV("team");
 $("#af2").onsubmit=async e=>{e.preventDefault();if(await rq(sb.rpc("platform_add_agent",{agent_email:$("#ae2").value}),"Added to the support team"))again()};
 b.querySelectorAll("[data-ra]").forEach(x=>x.onclick=async()=>{if(confirm("Remove from the support team?")&&await rq(sb.rpc("platform_remove_agent",{uid:x.dataset.ra}),"Removed"))again()});
 $("#gosd").onclick=()=>view("inbox");
 $("#crs").onclick=async()=>{if(await rq(sb.from("app_settings").upsert({key:"canned_replies",value:$("#cr").value}),"Quick replies saved"))await loadSettings()};
 $("#gf").onsubmit=async e=>{e.preventDefault();if(await rq(sb.from("global_contacts").insert({name:$("#gn").value,specialty:$("#gs").value,phone:$("#gp").value,area:$("#ga").value}),"Added")){await extra();again()}};
 b.querySelectorAll("[data-gx]").forEach(x=>x.onclick=async()=>{if(await rq(sb.from("global_contacts").delete().eq("id",x.dataset.gx),"Removed")){await extra();again()}})}
async function pMoney(b){await billLoad();const o=await sb.rpc("platform_orgs"),nm=Object.fromEntries((o.data||[]).map(r=>[r.id,r.name])),paid=invoices.filter(v=>v.status==="paid"),sum=paid.reduce((a,v)=>a+Number(v.amount),0);
 b.innerHTML=`<div class="kpis"><div class="card kpi"><b>${esc(cur())} ${sum}</b><span>collected</span></div><div class="card kpi"><b>${invoices.filter(v=>v.status==="submitted").length}</b><span>to confirm</span></div><div class="card kpi"><b>${invoices.filter(v=>v.status==="pending").length}</b><span>unpaid invoices</span></div></div>
 <div class="card" style="margin-bottom:16px"><h3>Plans</h3><div class="tbl"><table><tr><th>Plan</th><th>Price / month</th><th>Max plots</th><th>Max people</th><th>Description</th><th></th></tr>${plans.map(p=>`<tr data-pk="${p.key}"><td>${esc(p.name)}</td><td><input class="pp" type="number" min="0" value="${p.price}" style="width:90px"></td><td><input class="pm" type="number" min="0" value="${p.max_plots}" style="width:90px"></td><td><input class="pu" type="number" min="0" value="${p.max_members}" style="width:90px"></td><td><input class="pd" value="${esc(p.perks||"")}"></td><td><button class="btn sm" data-sp>Save</button></td></tr>`).join("")}</table></div><p class="mute">9999 means unlimited. Plans only apply when you switch “Charge for plans” on in Settings.</p></div>
 <div class="card"><h3>Invoices</h3>${invoices.map(v=>`<div class="note ${v.status==="paid"?"ok":v.status==="rejected"?"bad":""}"><b>${esc(v.reference)}</b> · ${esc(nm[v.org_id]||"")} · ${esc(v.plan)} · ${esc(v.currency)} ${v.amount} · ${esc(v.status)}${v.payer_ref?" · transaction "+esc(v.payer_ref):""} ${["submitted","pending"].includes(v.status)?`<button class="btn sm" data-ci="${v.id}">Confirm paid</button> <button class="btn sm ghost" data-ri="${v.id}">Reject</button>`:""}</div>`).join("")||`<p class="mute">No invoices yet.</p>`}</div>`;
 const again=()=>platV("money");
 b.querySelectorAll("[data-sp]").forEach(x=>x.onclick=async()=>{const tr=x.closest("tr");if(await rq(sb.from("plans").update({price:+tr.querySelector(".pp").value,max_plots:+tr.querySelector(".pm").value,max_members:+tr.querySelector(".pu").value,perks:tr.querySelector(".pd").value}).eq("key",tr.dataset.pk),"Plan saved"))again()});
 b.querySelectorAll("[data-ci]").forEach(x=>x.onclick=async()=>{if(await rq(sb.rpc("platform_confirm_invoice",{inv:x.dataset.ci,ok:true}),"Payment confirmed"))again()});
 b.querySelectorAll("[data-ri]").forEach(x=>x.onclick=async()=>{if(await rq(sb.rpc("platform_confirm_invoice",{inv:x.dataset.ri,ok:false}),"Payment rejected"))again()})}
async function pSet(b){await loadSettings();const S=k=>esc(settings[k]??"");
 b.innerHTML=`<div class="card"><h3>App settings</h3><form class="f" id="sf">${fld("s1","Charge for plans? (off = everything is free)",`<select id="s1">${opts([["false","Off: free for everyone"],["true","On: enforce plans and limits"]],settings.billing_enabled)}</select>`)}${fld("s2","Currency",`<input id="s2" value="${S("currency")}">`)}${fld("s3","AI assistant",`<select id="s3">${opts([["true","On"],["false","Off"]],settings.ai_enabled)}</select>`)}${fld("s4","AI answers per person per day",`<input id="s4" type="number" min="0" value="${S("ai_daily_limit")}">`)}${fld("s5","Payment instructions shown to admins (e.g. your MoMo number)",`<input id="s5" value="${S("payment_instructions")}">`,"full")}<div class="full"><button class="btn">Save settings</button></div></form></div>`;
 $("#sf").onsubmit=async e=>{e.preventDefault();if(await rq(sb.from("app_settings").upsert([["billing_enabled","s1"],["currency","s2"],["ai_enabled","s3"],["ai_daily_limit","s4"],["payment_instructions","s5"]].map(([k,i])=>({key:k,value:$("#"+i).value}))),"Settings saved"))await loadSettings()}}
async function pLog(b){const a=await sb.from("audit_log").select("*").order("created_at",{ascending:false}).limit(100);if(a.error)throw a.error;
 b.innerHTML=`<div class="card"><h3>Activity log (last 100)</h3><div class="tbl"><table><tr><th>When</th><th>Who</th><th>Did</th><th>To</th></tr>${a.data.map(x=>`<tr><td>${new Date(x.created_at).toLocaleString()}</td><td>${esc(x.actor_name||"")}</td><td>${esc(x.action)}</td><td>${esc(x.target||"")}${x.detail?" · "+esc(x.detail):""}</td></tr>`).join("")||`<tr><td colspan="4" class="mute">Nothing yet.</td></tr>`}</table></div></div>`}

/* ================= v9: learning loop, contact, install, error log ================= */
function contactLinks(){const e=CONTACT.email&&!/PASTE|YOUR/.test(CONTACT.email),l=CONTACT.linkedin&&!/PASTE|YOUR/.test(CONTACT.linkedin),a=[];
 if(e)a.push(`<a href="mailto:${esc(CONTACT.email)}?subject=${encodeURIComponent("PlotTag enquiry")}">Email ${esc(CONTACT.name)}</a>`);if(l)a.push(`<a href="${esc(CONTACT.linkedin)}" target="_blank" rel="noopener">LinkedIn</a>`);return a.length?"App enquiries: "+a.join(" · "):""}
$("#lcontact").innerHTML=contactLinks();$("#fcontact").innerHTML=contactLinks();
function showVerified(){const e=verifyErr?"That link didn’t work: "+decodeURIComponent(verifyErr.replace(/\+/g," "))+". Sign in, or create the account again.":"",m=verifiedMsg||(justVerified?"Email confirmed. Please sign in.":"");
 if(e||m){const el=$("#vmsg");el.textContent=e||m;el.className="note "+(e?"bad":"ok");setMode("in")}try{if(_loc0)history.replaceState(null,"",location.pathname)}catch(x){}}
let deferredPrompt=null;addEventListener("beforeinstallprompt",e=>{e.preventDefault();deferredPrompt=e});
let errN=0;function logErr(m,c){if(!sb||!me||!net||errN>=8)return;errN++;sb.rpc("log_error",{m:String(m||"").slice(0,300),c:String(c||"").slice(0,200),v:APP_VERSION}).then(()=>{},()=>{})}
addEventListener("error",e=>logErr(e.message,(e.filename||"").split("/").pop()+":"+e.lineno));addEventListener("unhandledrejection",e=>logErr((e.reason&&e.reason.message)||e.reason,"promise"));

/* ---- learning: small on-device search that improves with feedback, plus numbers learned from real records ---- */
let KBX=[],LC={},LP={},PW=[],KBI=null;
const STOPW=new Set("the a an and or to of in on for is are my i me it with how do does what why can you your this that be have has was were at as from not no there get got".split(" "));
const tok=t=>String(t||"").toLowerCase().replace(/[^a-z0-9 ]+/g," ").split(/\s+/).filter(w=>w.length>1&&!STOPW.has(w)).map(w=>w.replace(/(ing|ed|es|s)$/,""));
const fvote=()=>lg("plottag.fv")||{};
function kbIndex(){const docs=FAQ.map((f,i)=>({id:"f"+i,q:f[1],a:f[2],src:"faq"})).concat(KBX.map(k=>({id:k.id,q:k.question,a:k.answer,src:"learned",h:k.helpful,u:k.unhelpful}))),df={};
 docs.forEach(d=>{d.tf={};tok(d.q+" "+d.q+" "+d.a).forEach(w=>d.tf[w]=(d.tf[w]||0)+1);Object.keys(d.tf).forEach(w=>df[w]=(df[w]||0)+1)});const N=docs.length;
 docs.forEach(d=>{let n=0;d.v={};for(const w in d.tf){const x=d.tf[w]*Math.log(1+N/df[w]);d.v[w]=x;n+=x*x}d.n=Math.sqrt(n)||1});KBI={docs,df,N}}
function kbSearch(q,n=3){if(!KBI)kbIndex();const qt=tok(q);if(!qt.length)return[];const qv={};qt.forEach(w=>qv[w]=(qv[w]||0)+1);let qn=0;for(const w in qv){qv[w]*=Math.log(1+KBI.N/(KBI.df[w]||1));qn+=qv[w]*qv[w]}qn=Math.sqrt(qn)||1;const fv=fvote();
 return KBI.docs.map(d=>{let s=0;for(const w in qv)if(d.v[w])s+=qv[w]*d.v[w];s/=qn*d.n;const v=d.src==="faq"?(fv[d.id]||{h:0,u:0}):{h:d.h||0,u:d.u||0};s*=1+.15*Math.log1p(v.h)-.2*Math.log1p(v.u);return{...d,score:s}}).filter(d=>d.score>=.12).sort((a,b)=>b.score-a.score).slice(0,n)}
function vote(d,good){if(d.src==="learned"){if(net&&sb)sb.rpc("kb_vote",{kid:d.id,good}).then(()=>{},()=>{});const k=KBX.find(x=>x.id===d.id);if(k){good?k.helpful++:k.unhelpful++;kbIndex()}}else{const fv=fvote();fv[d.id]=fv[d.id]||{h:0,u:0};good?fv[d.id].h++:fv[d.id].u++;ls("plottag.fv",fv)}}
function logHelp(outcome,q,kb){if(!net||!sb||!me)return;sb.from("help_events").insert({outcome,question:String(q||"").slice(0,300),kb_id:kb}).then(()=>{},()=>{})}
async function learnLoad(force){const old=lg("plottag.learn");if(sb&&me&&net&&(force===true||!old||old.who!==me.id||Date.now()-(old.at||0)>6*36e5)){try{const [k,c,p,w]=await Promise.all([sb.from("kb_articles").select("*").eq("status","approved"),sb.rpc("crop_learning"),sb.rpc("product_learning"),sb.rpc("pest_watch",{days:14})]);
  if(!k.error)KBX=k.data||[];if(!c.error)LC=Object.fromEntries((c.data||[]).map(r=>[r.crop,r]));if(!p.error)LP=Object.fromEntries((p.data||[]).map(r=>[r.item,r]));if(!w.error)PW=w.data||[];ls("plottag.learn",{KBX,LC,LP,PW,who:me.id,at:Date.now()})}catch(e){}}
 else{const c=lg("plottag.learn");if(c){KBX=c.KBX||[];LC=c.LC||{};LP=c.LP||{};PW=c.PW||[]}}kbIndex();if(!$("#v-home").classList.contains("hide"))homeV()}
function hvR(crop,date,sep="to"){const k=KB[crop],L=LC[crop];let a=k.d[0],b=k.d[1],note="";if(L&&L.n>=5){a=Math.round(L.p25);b=Math.round(L.p75);note=` (based on ${L.n} local harvests)`}return `${addDays(date,a)} ${sep} ${addDays(date,b)}${note}`}
function helpSearch(e){e.preventDefault();const q=$("#hq").value.trim();if(!q)return;const r=kbSearch(q,3);logHelp("search",q,null);
 $("#hres").innerHTML=(r.length?r.map((d,i)=>`<button class="opt" data-d="${i}"><b>${esc(d.q)}</b><br><span class="mute">${d.src==="learned"?"Answered by our team":"Help topic"}</span></button>`).join(""):`<p class="mute">No match yet.</p>`)+`<button class="opt" id="hq2">${r.length?"None of these: ask the assistant":"Ask the assistant"}</button>`;
 $("#hres").querySelectorAll("[data-d]").forEach(b=>b.onclick=()=>helpDoc(r[+b.dataset.d],q));$("#hq2").onclick=()=>{logHelp("search_failed",q,null);helpChat(q)}}
function helpDoc(d,q){$("#help").innerHTML=hx(esc(d.q))+`<p style="white-space:pre-wrap">${esc(d.a)}</p><p class="mute">Did this help?</p><div class="row"><button class="btn sm" id="hy">Yes, thanks</button><button class="btn sm ghost" id="hn">No, ask the assistant</button><button class="btn sm ghost" id="hb">Back</button></div>`;bindHx();
 $("#hy").onclick=()=>{vote(d,true);logHelp("faq_helped",q||d.q,d.id);$("#help").close();toast("Glad that helped")};$("#hn").onclick=()=>{vote(d,false);logHelp("faq_failed",q||d.q,d.id);helpChat(q||d.q)};$("#hb").onclick=helpMenu}
const chatRefresh0=chatRefresh;chatRefresh=function(wait){chatRefresh0(wait);const last=chat[chat.length-1],cl=$("#cl");
 if(!wait&&last&&last.role==="assistant"&&!last.fb&&cl){cl.insertAdjacentHTML("beforeend",`<div class="row"><span class="mute">Was this helpful?</span><button class="btn sm ghost" data-fb="1">Yes</button><button class="btn sm ghost" data-fb="0">No</button></div>`);cl.scrollTop=cl.scrollHeight;
  cl.querySelectorAll("[data-fb]").forEach(b=>b.onclick=()=>{last.fb=1;const q=chat.slice().reverse().find(m=>m.role==="user");logHelp(b.dataset.fb==="1"?"ai_helped":"ai_failed",q?q.content:"",null);toast("Thanks, this helps us improve");chatRefresh0(false)})}};
const helpTicket0=helpTicket;helpTicket=function(){logHelp("to_person",(chat.slice().reverse().find(m=>m.role==="user")||{}).content||"",null);helpTicket0()};
function pestCard(){const L=PW.filter(x=>x.n>0).sort((a,b)=>b.n-a.n).slice(0,5);return `<div class="card" style="margin-bottom:14px"><h3>Pest watch</h3><p class="mute" style="margin:0 0 6px">Reported in the last 2 weeks</p>${L.map(x=>`<div class="note ${x.n>=3?"bad":""}"><b>${esc(x.item)}</b> on ${esc(x.crop||"crops")} · ${x.n} plot${x.n>1?"s":""} ${x.scope==="region"?"on other farms":"in your space"}</div>`).join("")}<p class="mute" style="margin:6px 0 0">Scout your plots and log what you find so this warning stays accurate.</p></div>`}
const homeV2=homeV;homeV=function(){homeV2();const hb=$("#hbody");if(hb&&PW.length&&me&&me.role!=="market"&&roleKey()!=="agent"&&roleKey()!=="ext"&&feat("pest"))hb.insertAdjacentHTML("afterbegin",pestCard())};
function kbDialog(it,after){const d=$("#udlg");d.innerHTML=`<div class="row" style="justify-content:space-between"><h3 style="margin:0">${it.id?"Edit FAQ answer":"New FAQ answer"}</h3><button class="btn sm ghost" id="kx">Close</button></div><form id="kf" style="display:grid;gap:10px;margin-top:10px"><div><label for="kq">Question (the way a farmer would ask it)</label><textarea id="kq" rows="2" required>${esc(it.q||"")}</textarea></div><div><label for="ka">Answer (plain words, no pesticide doses)</label><textarea id="ka" rows="5" required>${esc(it.a||"")}</textarea></div><button class="btn">Save</button></form>`;d.showModal();$("#kx").onclick=()=>d.close();
 $("#kf").onsubmit=async e=>{e.preventDefault();const row={question:$("#kq").value.trim(),answer:$("#ka").value.trim(),source:it.src||"team",status:"approved",...(it.space&&!it.id?{org_id:me.org_id}:{})},r=it.id?await sb.from("kb_articles").update(row).eq("id",it.id):await sb.from("kb_articles").insert(row);if(r.error)return toast(r.error.message);d.close();toast("Saved. Everyone gets this answer now.");await learnLoad(true);if(after)after()}}
const drawThread0=drawThread;drawThread=async function(){await drawThread0();const t=tickets.find(x=>x.id===thr);if(!t||!(me.platform||me.agent)||t.created_by===me.id)return;const hb=$("#hb");if(!hb)return;hb.insertAdjacentHTML("beforebegin",`<button class="btn sm ghost" id="skb">Save answer as FAQ</button>`);
 $("#skb").onclick=async()=>{const r=await sb.from("ticket_messages").select("*").eq("ticket_id",thr).order("created_at"),ms=r.data||[],first=ms.find(m=>m.sender_role==="user"),last=[...ms].reverse().find(m=>m.sender_role==="support"||m.sender_role==="staff");kbDialog({q:(t.subject+(first?". "+first.body:"")).slice(0,300),a:last?last.body:"",src:"ticket"})}};
async function pLearn(b){const [ev,kb,er,cl]=await Promise.all([sb.from("help_events").select("outcome,question,created_at").order("created_at",{ascending:false}).limit(500),sb.from("kb_articles").select("*").order("created_at",{ascending:false}),sb.from("app_errors").select("*").order("count",{ascending:false}).limit(15),sb.rpc("crop_learning")]);
 if(ev.error)throw ev.error;const E=ev.data||[],good=E.filter(x=>/helped/.test(x.outcome)).length,bad=E.filter(x=>/failed|to_person/.test(x.outcome)).length,K=kb.data||[],grp={};
 E.filter(x=>/failed|to_person/.test(x.outcome)&&x.question).forEach(x=>{const k=tok(x.question).sort().join(" ")||x.question.toLowerCase();(grp[k]=grp[k]||{q:x.question,n:0}).n++});const gl=Object.values(grp).sort((a,c)=>c.n-a.n).slice(0,10);
 b.innerHTML=`<div class="kpis"><div class="card kpi"><b>${E.length}</b><span>recent help searches</span></div><div class="card kpi"><b>${good}</b><span>answers that helped</span></div><div class="card kpi"><b>${bad}</b><span>that did not help</span></div><div class="card kpi"><b>${K.length}</b><span>learned FAQ answers</span></div></div>
 <div class="card" style="margin-bottom:16px"><h3>Questions people could not get answered</h3><p class="mute">Write an answer once and everyone gets it. The AI assistant reads these too.</p>${gl.map((g,i)=>`<div class="note">${esc(g.q)} <span class="mute">asked ${g.n} time${g.n>1?"s":""}</span> <button class="btn sm" data-wa="${i}" style="margin-left:6px">Write answer</button></div>`).join("")||`<p class="mute">Nothing yet. Questions show up here after people use Help.</p>`}<p><button class="btn sm ghost" id="kbn">Add an FAQ answer</button></p></div>
 <div class="card" style="margin-bottom:16px"><h3>Learned FAQ answers</h3>${K.map((k,i)=>`<div class="note"><b>${esc(k.question)}</b><br><span class="mute">${esc(String(k.answer).slice(0,140))}</span><br><span class="mute">${k.helpful} helpful · ${k.unhelpful} not helpful</span> <button class="btn sm ghost" data-ke="${i}">Edit</button> <button class="btn sm red" data-kd="${k.id}">Delete</button></div>`).join("")||`<p class="mute">None yet.</p>`}</div>
 <div class="card" style="margin-bottom:16px"><h3>What the app learned from real records</h3><p class="mute">Shown to farmers once at least 5 finished plots agree. No names are shared.</p><div class="tbl"><table><tr><th>Crop</th><th>Harvests</th><th>Days to first harvest</th><th>Germination</th><th>Yield kg per m²</th></tr>${(cl.data||[]).map(r=>`<tr><td>${esc(r.crop)}</td><td>${r.n}</td><td>${Math.round(r.p25)} to ${Math.round(r.p75)} (typical ${Math.round(r.med)})</td><td>${r.avg_germ!=null?Math.round(r.avg_germ)+"% ("+r.n_germ+" checks)":"–"}</td><td>${r.avg_yield_m2!=null?(+r.avg_yield_m2).toFixed(2):"–"}</td></tr>`).join("")||`<tr><td colspan="5" class="mute">Needs 3 or more finished plots of a crop.</td></tr>`}</table></div></div>
 <div class="card"><h3>App errors (fix the top ones first)</h3>${(er.data||[]).map(x=>`<div class="note bad"><b>${x.count}×</b> ${esc(x.msg)} <span class="mute">${esc(x.ctx)} · v${esc(x.ver||"")} · last ${new Date(x.last_seen).toLocaleDateString()}</span></div>`).join("")||`<p class="mute">No errors reported.</p>`}</div>`;
 const again=()=>platV("learn");b.querySelectorAll("[data-wa]").forEach(x=>x.onclick=()=>kbDialog({q:gl[+x.dataset.wa].q},again));$("#kbn").onclick=()=>kbDialog({},again);
 b.querySelectorAll("[data-ke]").forEach(x=>x.onclick=()=>{const k=K[+x.dataset.ke];kbDialog({id:k.id,q:k.question,a:k.answer,src:k.source},again)});
 b.querySelectorAll("[data-kd]").forEach(x=>x.onclick=async()=>{if(confirm("Delete this FAQ answer?")&&await rq(sb.from("kb_articles").delete().eq("id",x.dataset.kd),"Deleted")){await learnLoad(true);again()}})}

/* ================= v10: consent, robot check, permissions, spaces, community, learning library ================= */
const TERMS_VERSION="1.0";
const CAPTCHA={provider:CFG.CAPTCHA_PROVIDER||"",key:CFG.CAPTCHA_SITE_KEY||""};
let capTok="",capWid=null;const needCap=()=>!!(CAPTCHA.provider&&CAPTCHA.key);
function capInit(){if(!needCap())return;$("#captcha").classList.remove("hide");if(NATIVE)return nativeCaptcha(t=>capTok=t);const h=CAPTCHA.provider==="hcaptcha",sc=document.createElement("script");sc.src=h?"https://js.hcaptcha.com/1/api.js?render=explicit":"https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";sc.async=true;
 sc.onload=()=>{try{const o={sitekey:CAPTCHA.key,callback:t=>capTok=t,"expired-callback":()=>capTok=""};capWid=h?hcaptcha.render("captcha",o):turnstile.render("#captcha",o)}catch(e){}};document.head.appendChild(sc)}
function capReset(){capTok="";if(NATIVE){if(needCap())nativeCaptcha(t=>capTok=t);return}try{CAPTCHA.provider==="hcaptcha"?hcaptcha.reset(capWid):turnstile.reset(capWid)}catch(e){}}
capInit();

/* ---- space features ---- */
const FEATS=[["market","Market and buyers"],["qr","QR tags and scanning"],["growth","Crop growth animation"],["dashboard","Dashboard and exports"],["learn","Learning library"],["community","Community"],["ext","Extension help numbers"],["ai","AI assistant"],["pest","Pest watch"]];
const feat=k=>!(org&&org.features&&org.features[k]===false);
function featView(v){const m={market:"market",dash:"dashboard",learn:"learn",community:"community",ext:"ext",scan:"qr",qrall:"qr"};if(org&&org.kind==="extension"&&["plots","dash","market","bill"].includes(v))return false;return m[v]?feat(m[v]):true}
function applyFeatures(){["qr","growth","ai"].forEach(k=>document.body.classList.toggle("nf-"+k,!feat(k)))}
const helpChat0=helpChat;helpChat=function(seed){if(!feat("ai")){helpTicket();return}helpChat0(seed)};
Object.assign(ICON,{play:'<circle cx="12" cy="12" r="9"/><path d="M10 8.500l5 3.500-5 3.500z"/>',chat:'<path d="M21 12a8 8 0 01-11.500 7.200L4 20l1-4.500A8 8 0 1121 12z"/>'});
Object.assign(TILEI,{learn:"play",community:"chat",faq:"help"});
NAV.farmer=[["home","Home","home"],["plots","Plots","leaf"],["learn","Learn","play"],["community","Community","chat"],["settings","Profile","user"]];
NAV.officer=[["home","Home","home"],["plots","Plots","leaf"],["inbox","Requests","inbox"],["community","Community","chat"],["settings","Profile","user"]];
NAV.admin=[["home","Home","home"],["plots","Plots","leaf"],["market","Market","store"],["team","Team","users"],["settings","Profile","user"]];
NAV.ext=[["home","Home","home"],["inbox","Questions","inbox"],["learn","Learn","play"],["community","Community","chat"],["settings","Profile","user"]];

/* ---- photos and files ---- */
async function uploadMedia(file,bucket,max){let body=file,ct=file.type||"application/octet-stream";if(/^image\//.test(ct)){body=await resize(file,max||1100);ct="image/jpeg"}
 const ext=ct==="image/jpeg"?"jpg":(file.name.split(".").pop()||"bin").toLowerCase().replace(/[^a-z0-9]/g,"").slice(0,5),path=me.id+"/"+Date.now()+"-"+Math.random().toString(36).slice(2,7)+"."+ext,u=await sb.storage.from(bucket).upload(path,body,{upsert:false,contentType:ct});
 if(u.error)throw u.error;return sb.storage.from(bucket).getPublicUrl(path).data.publicUrl}
const photoErr=x=>"Photo not saved: "+(/row-level|policy|not found|bucket|permission/i.test((x&&x.message)||"")?"uploads are not set up yet. Ask the app owner to run SQL file 09. ":"")+((x&&x.message)||x);
$("#pph2").onclick=()=>$("#pphf").click();
$("#pphf").onchange=async e=>{const f=e.target.files[0];e.target.value="";const p=P(sel);if(!f||!p)return;if(!net)return toast("Go online to upload a photo");toast("Uploading photo…");
 try{const url=await uploadMedia(f,"plot-photos",1100),r=await sb.rpc("set_plot_photo",{pid:p.id,url});if(r.error)throw r.error;p.photo_url=url;cache();toast("Photo saved");refresh()}catch(x){toast(photoErr(x))}};

/* ---- consent and permissions after sign-in ---- */
let afterDone=null;
function afterLogin(){if(!me||afterDone===me.id)return;afterDone=me.id;if(!tosCheck())permCheck()}
const welcome0=welcome;welcome=function(){welcome0();setTimeout(afterLogin,900)};
function tosCheck(){if(!me||!("terms_version" in me)||me.terms_version===TERMS_VERSION)return false;const d=$("#tosd");
 d.innerHTML=`<h3>Our Privacy Notice and Terms</h3><p>Before you continue, please read and accept the latest <a href="privacy.html" target="_blank" rel="noopener">Privacy Notice</a> and <a href="terms.html" target="_blank" rel="noopener">Terms of Use</a> (version ${TERMS_VERSION}).</p><label class="row" style="gap:8px;align-items:flex-start"><input type="checkbox" id="tosc" style="width:auto;margin-top:4px"><span>I have read and agree to both.</span></label><div class="row" style="margin-top:12px"><button class="btn" id="tosa">Accept and continue</button><button class="btn ghost" id="tosx">Sign out</button></div>`;
 d.showModal();$("#tosc").focus();d.oncancel=e=>e.preventDefault();$("#tosx").onclick=()=>{d.close();sb.auth.signOut()};
 $("#tosa").onclick=async()=>{if(!$("#tosc").checked)return toast("Tick the box to continue");const r=await sb.rpc("accept_terms",{v:TERMS_VERSION});if(r.error)return toast(r.error.message);me.terms_version=TERMS_VERSION;d.close();permCheck()};return true}
async function permState(){const o={};if(NATIVE){try{o.geolocation=(await NP.Geolocation.checkPermissions()).location}catch(e){}try{o.notifications=(await NP.LocalNotifications.checkPermissions()).display}catch(e){}return o}for(const n of ["geolocation","camera","notifications"]){try{o[n]=(await navigator.permissions.query({name:n})).state}catch(e){o[n]=(n==="notifications"&&"Notification" in window)?(Notification.permission==="default"?"prompt":Notification.permission):"unknown"}}return o}
function permHtml(st){const row=(k,t,d)=>`<div class="note ${st[k]==="granted"?"ok":""}"><b>${t}</b> ${st[k]==="granted"?'<span class="pill">on</span>':""}<p class="mute" style="margin:2px 0 6px">${d}</p>${st[k]==="granted"?"":`<button class="btn sm" data-pm="${k}">Allow</button>`}${st[k]==="denied"?' <span class="mute">Blocked. Change it in your browser or phone settings.</span>':""}</div>`;
 return row("geolocation","Location","Local weather, and fills in your plot’s position.")+row("camera","Camera","Scan plot QR codes and take field photos.")+row("notifications","Notifications","Watering reminders, weather warnings and answers to your questions.")}
async function permAsk(k){try{if(k==="geolocation")await new Promise((ok,no)=>navigator.geolocation.getCurrentPosition(g=>{ls("plottag.loc",{lat:+g.coords.latitude.toFixed(4),lng:+g.coords.longitude.toFixed(4)});ok()},no));else if(k==="camera"){const st=await navigator.mediaDevices.getUserMedia({video:true});st.getTracks().forEach(t=>t.stop())}else await enablePush()}catch(e){toast("Not allowed: "+(e.message||"blocked"))}}
async function permDialog(){const d=$("#permd"),draw=async()=>{const st=await permState();d.innerHTML=`<h3>Allow what PlotTag needs</h3><p class="mute">These are optional. You can change them later in Settings.</p>${permHtml(st)}<p><button class="btn" id="permok">Continue</button></p>`;
  d.querySelectorAll("[data-pm]").forEach(b=>b.onclick=async()=>{await permAsk(b.dataset.pm);draw()});$("#permok").onclick=()=>{ls("plottag.perm."+me.id,1);d.close();learnLoad()}};await draw();if(!d.open)d.showModal()}
function permCheck(){if(me&&!lg("plottag.perm."+me.id))permDialog()}

/* ---- offline sync wake-ups, protocol links, quick note ---- */
if("serviceWorker" in navigator)navigator.serviceWorker.addEventListener("message",e=>{if(e.data&&e.data.type==="sync"&&me)syncNow()});
function regSync(){if(!("serviceWorker" in navigator))return;navigator.serviceWorker.ready.then(r=>{if(r.sync)r.sync.register("plottag-sync").catch(()=>{});if(r.periodicSync)r.periodicSync.register("plottag-refresh",{minInterval:12*36e5}).catch(()=>{})}).catch(()=>{})}
regSync();
function protoId(){const x=new URLSearchParams(location.search).get("proto");return x?decodeURIComponent(x).replace(/^web\+plottag:/i,"").replace(/^\/+/,""):null}
function quickNote(){if(!P(sel)&&plots[0])sel=plots[0].id;pick(sel,"log");setTimeout(()=>{if($("#jt")){$("#jt").value="note";$("#jt").dispatchEvent(new Event("change"));$("#ji").focus()}},500)}

/* ---- settings: permissions, space features, extension space ---- */
const settingsV0=settingsV;settingsV=function(){settingsV0();const el=$("#v-settings");
 permState().then(st=>{if($("#v-settings")!==el)return;el.insertAdjacentHTML("beforeend",`<div class="card" style="margin-top:14px"><h3>Permissions</h3>${permHtml(st)}</div>`);el.querySelectorAll("[data-pm]").forEach(b=>b.onclick=async()=>{await permAsk(b.dataset.pm);settingsV()})});
 if(admin()&&org){const f=org.features||{},isExt=org.kind==="extension";
  el.insertAdjacentHTML("beforeend",`<div class="card" style="margin-top:14px"><h3>Features for ${esc(org.name)}</h3><p class="mute">Turn off what this space does not need. People will no longer see it.</p>${FEATS.filter(([k])=>!(isExt&&["market","qr","growth","dashboard","pest"].includes(k))).map(([k,l])=>`<label class="row" style="gap:8px;margin:6px 0;font-size:15px;color:var(--ink)"><input type="checkbox" data-ft2="${k}" ${f[k]===false?"":"checked"} style="width:auto"> ${l}</label>`).join("")}<p><button class="btn sm" id="ftsave">Save features</button></p></div>`);
  $("#ftsave").onclick=async()=>{const o={};el.querySelectorAll("[data-ft2]").forEach(c=>{if(!c.checked)o[c.dataset.ft2]=false});if(await rq(sb.rpc("set_features",{f:o}),"Features saved")){org.features=o;cache();gate("app");refresh()}};
  if(!isExt)sb.rpc("ext_spaces").then(r=>{const L=r.data||[];if(!L.length||$("#v-settings")!==el)return;el.insertAdjacentHTML("beforeend",`<div class="card" style="margin-top:14px"><h3>Extension space</h3><p class="mute">Link an extension space so its officers answer your farmers’ crop questions, publish learning material for you, and help in your community.</p><select id="exs"><option value="">None</option>${opts(L.map(x=>[x.id,x.name]),org.ext_org_id||"")}</select><p><button class="btn sm" id="exsave">Save</button></p></div>`);
   $("#exsave").onclick=async()=>{const v=$("#exs").value||null;if(await rq(sb.rpc("set_extension_space",{eid:v}),"Saved")){org.ext_org_id=v;cache()}}});
  else el.insertAdjacentHTML("beforeend",`<div class="card" style="margin-top:14px"><h3>About this extension space</h3><textarea id="abt" rows="3" placeholder="Who you are, which areas you serve">${esc(org.about||"")}</textarea><p><button class="btn sm" id="abs">Save</button></p></div>`),$("#abs").onclick=async()=>{if(await rq(sb.rpc("update_org_about",{txt:$("#abt").value}),"Saved")){org.about=$("#abt").value;cache()}}}};

/* ---- space FAQ ---- */
async function faqV(){const el=$("#v-faq");el.innerHTML="<h2>Space FAQ</h2><p class='mute'>Loading…</p>";const r=await sb.from("kb_articles").select("*").eq("org_id",me.org_id).order("created_at",{ascending:false});if(r.error){el.innerHTML=`<h2>Space FAQ</h2><div class="note bad">${esc(r.error.message)}</div>`;return}
 const L=r.data||[],ext=org&&org.kind==="extension";
 el.innerHTML=`<h2>Space FAQ</h2><p class="lead">${ext?"Answers written here appear in Help for every farm space you serve, and the AI assistant uses them.":"Questions and answers for your own space. Your members see them in Help, and the AI assistant uses them too."}</p><p><button class="btn sm" id="fqa">Add a question and answer</button></p>
 ${L.map((k,i)=>`<div class="card" style="margin-bottom:10px"><b>${esc(k.question)}</b><p style="margin:6px 0;white-space:pre-wrap">${esc(k.answer)}</p><span class="mute">${k.helpful} helpful · ${k.unhelpful} not helpful</span><div class="row" style="margin-top:8px"><button class="btn sm ghost" data-fe="${i}">Edit</button><button class="btn sm red" data-fd="${k.id}">Delete</button></div></div>`).join("")||`<p class="mute">No answers yet. Add the questions your people ask most.</p>`}`;
 const again=()=>faqV();$("#fqa").onclick=()=>kbDialog({space:true},again);
 el.querySelectorAll("[data-fe]").forEach(b=>b.onclick=()=>{const k=L[+b.dataset.fe];kbDialog({id:k.id,q:k.question,a:k.answer,src:k.source},again)});
 el.querySelectorAll("[data-fd]").forEach(b=>b.onclick=async()=>{if(confirm("Delete this answer?")&&await rq(sb.from("kb_articles").delete().eq("id",b.dataset.fd),"Deleted")){await learnLoad(true);again()}})}

/* ---- learning library ---- */
const safeUrl=u=>/^https?:\/\//i.test(u||"")?u:"";
function embed(u){u=safeUrl(u);if(!u)return"";if(NATIVE&&/youtu\.?be|vimeo/.test(u))return `<div style="padding:16px 16px 0"><a class="btn sm" href="${esc(u)}" target="_blank" rel="noopener">Watch the video</a></div>`;let m=u.match(/(?:youtu\.be\/|[?&]v=|embed\/|shorts\/)([\w-]{11})/);if(m)return `<iframe src="https://www.youtube-nocookie.com/embed/${m[1]}" title="Video" allowfullscreen loading="lazy" style="width:100%;aspect-ratio:16/9;border:0;border-radius:14px"></iframe>`;
 m=u.match(/vimeo\.com\/(?:video\/)?(\d+)/);if(m)return `<iframe src="https://player.vimeo.com/video/${m[1]}" title="Video" allowfullscreen loading="lazy" style="width:100%;aspect-ratio:16/9;border:0;border-radius:14px"></iframe>`;
 if(/\.(mp4|webm|mov)(\?|$)/i.test(u))return `<video controls preload="metadata" src="${esc(u)}" style="width:100%;border-radius:14px"></video>`;if(/\.(png|jpe?g|webp|gif)(\?|$)/i.test(u))return `<img src="${esc(u)}" alt="" style="width:100%;border-radius:14px">`;return `<a class="btn sm" href="${esc(u)}" target="_blank" rel="noopener">Open</a>`}
const linkOnly=u=>/^\s*<(a|div)/.test(embed(u)); // no player for this address, so show a button instead
async function learnV(){const el=$("#v-learn");el.innerHTML="<h2>Learn</h2><p class='mute'>Loading…</p>";const r=await sb.from("library_items").select("*").order("created_at",{ascending:false}).limit(80);if(r.error){el.innerHTML=`<h2>Learn</h2><div class="note bad">${esc(r.error.message)}<br>If this mentions a missing table, run supabase/sql/09_spaces_community.sql.</div>`;return}
 const L=r.data||[],can=staff()||me.platform,names={};if(org)names[org.id]=org.name;try{(await sb.rpc("ext_spaces")).data.forEach(x=>names[x.id]=x.name)}catch(e){}
 const crops=[...new Set(L.map(x=>x.crop).filter(Boolean))],pub=(org&&org.kind==="extension")||me.platform;
 el.innerHTML=`<h2>Learn</h2><p class="lead">Videos, guides and pictures from extension officers and your own space.</p>
 ${crops.length?`<div class="row" style="margin-bottom:12px"><select id="lf" style="width:auto"><option value="">All crops</option>${crops.map(c=>`<option>${esc(c)}</option>`).join("")}</select></div>`:""}
 <div class="mgrid" id="lg"></div>
 ${can?`<form class="card f" id="lfm" style="margin-top:16px"><h3 class="full">Add learning material</h3>${fld("lt","Title",`<input id="lt" required>`,"full")}${fld("lk","Type",`<select id="lk">${opts([["video","Video"],["article","Article"],["image","Picture"],["file","File (PDF)"]])}</select>`)}${fld("lc2","Crop (optional)",`<select id="lc2"><option value="">Any</option>${opts(CROPS)}</select>`)}${fld("lu","Link (YouTube, Vimeo or any web address)",`<input id="lu" type="url" placeholder="https://">`,"full")}${fld("lfl","…or upload a file (video, picture or PDF, up to 50 MB)",`<input id="lfl" type="file" accept="video/*,image/*,application/pdf">`,"full")}${fld("lb","Description or the article text",`<textarea id="lb" rows="4"></textarea>`,"full")}${pub?`<label class="full row" style="gap:8px;color:var(--ink)"><input type="checkbox" id="lpb" style="width:auto"> Show to everyone using PlotTag, not just the spaces I serve</label>`:""}<div class="full"><button class="btn">Publish</button></div></form>`:""}`;
 const draw=()=>{const c=$("#lf")?$("#lf").value:"",A=L.filter(x=>!c||x.crop===c);$("#lg").innerHTML=A.map(x=>`<div class="lcard" style="padding-bottom:6px">${x.url&&!linkOnly(x.url)?embed(x.url):""}<div><b style="font-size:17px">${esc(x.title)}</b><span class="mute">${esc(names[x.org_id]||"PlotTag")}${x.crop?" · "+esc(x.crop):""} · ${new Date(x.created_at).toLocaleDateString()}</span>${x.body?`<p style="margin:4px 0;white-space:pre-wrap">${esc(x.body)}</p>`:""}${linkOnly(x.url)?`<p style="margin:8px 0"><a class="btn sm" href="${esc(x.url)}" target="_blank" rel="noopener">${x.kind==="video"?"Watch the video":"Open"}</a></p>`:""}${can&&(x.org_id===me.org_id||me.platform)?`<button class="btn sm red" data-ld2="${x.id}">Delete</button>`:""}</div></div>`).join("")||`<p class="mute">Nothing here yet.</p>`;
  $("#lg").querySelectorAll("[data-ld2]").forEach(b=>b.onclick=async()=>{if(confirm("Delete this item?")&&await rq(sb.from("library_items").delete().eq("id",b.dataset.ld2),"Deleted"))learnV()})};draw();if($("#lf"))$("#lf").onchange=draw;
 if($("#lfm"))$("#lfm").onsubmit=async e=>{e.preventDefault();let url=safeUrl($("#lu").value.trim()),f=$("#lfl").files[0];if(f){if(f.size>50*1024*1024)return toast("That file is bigger than 50 MB. Upload it to YouTube and paste the link instead.");toast("Uploading…");try{url=await uploadMedia(f,"media",1400)}catch(x){return toast("Upload failed: "+x.message)}}
  if(!url&&!$("#lb").value.trim())return toast("Add a link, a file or some text");const row={title:$("#lt").value.trim(),kind:$("#lk").value,url:url||null,body:$("#lb").value.trim()||null,crop:$("#lc2").value||null,is_public:!!($("#lpb")&&$("#lpb").checked)};
  if(me.platform&&!me.org_id){row.org_id=null;row.is_public=true}if(await rq(sb.from("library_items").insert(row),"Published"))learnV()}}

/* ---- community ---- */
const BADGE={admin:"Admin",officer:"Officer",extension:"Extension officer",market:"Buyer"};
const ago=d=>{const m=Math.floor((Date.now()-new Date(d))/6e4);return m<1?"just now":m<60?m+" min ago":m<1440?Math.floor(m/60)+" h ago":Math.floor(m/1440)+" d ago"};
let cmCom={},cmLike={},cmNames={};
async function communityV(){const el=$("#v-community");el.innerHTML="<h2>Community</h2><p class='mute'>Loading…</p>";
 const p=await sb.from("posts").select("*").order("pinned",{ascending:false}).order("created_at",{ascending:false}).limit(40);if(p.error){el.innerHTML=`<h2>Community</h2><div class="note bad">${esc(p.error.message)}<br>If this mentions a missing table, run supabase/sql/09_spaces_community.sql.</div>`;return}
 const P2=p.data||[],ids=P2.map(x=>x.id);cmCom={};cmLike={};
 if(ids.length){const [c,l]=await Promise.all([sb.from("comments").select("*").in("post_id",ids).order("created_at"),sb.from("post_likes").select("*").in("post_id",ids)]);(c.data||[]).forEach(x=>(cmCom[x.post_id]=cmCom[x.post_id]||[]).push(x));(l.data||[]).forEach(x=>(cmLike[x.post_id]=cmLike[x.post_id]||[]).push(x.user_id))}
 const ext=org&&org.kind==="extension";cmNames={};if(ext){const o=await sb.rpc("ext_linked_spaces");(o.data||[]).forEach(x=>cmNames[x.id]=x.name)}
 const mod=p=>me.platform||(staff()&&(p.org_id===me.org_id||ext));
 const com=c=>`<div class="cmt"><b>${esc(c.author_name||"")}</b>${BADGE[c.author_role]?`<span class="badge">${BADGE[c.author_role]}</span>`:""} <span class="mute">${ago(c.created_at)}</span><div style="white-space:pre-wrap">${esc(c.body)}</div>${c.author_id===me.id||mod({org_id:me.org_id})?`<button class="linkbtn" data-a="cd" data-id="${c.id}" style="font-size:12px">Delete</button>`:""}</div>`;
 const card=p=>{const lk=cmLike[p.id]||[],cs=cmCom[p.id]||[];return `<div class="post" data-pid="${p.id}"><div class="who"><span class="av" style="width:40px;height:40px;font-size:15px">${esc(ini(p.author_name))}</span><div><b>${esc(p.author_name||"")}</b>${BADGE[p.author_role]?`<span class="badge">${BADGE[p.author_role]}</span>`:""}<div class="mute" style="font-size:12px">${ago(p.created_at)}${p.crop?" · "+esc(p.crop):""}${ext&&cmNames[p.org_id]?" · "+esc(cmNames[p.org_id]):""}${p.pinned?" · pinned":""}${p.hidden?" · hidden":""}</div></div></div>
  <p style="white-space:pre-wrap;margin:10px 0 0">${esc(p.body)}</p>${(p.images||[]).length?`<div class="pimgs">${p.images.map(u=>safeUrl(u)?`<img loading="lazy" src="${esc(u)}" alt="Picture shared in the post">`:"").join("")}</div>`:""}
  <div class="row" style="margin:10px 0 4px"><button class="btn sm ${lk.includes(me.id)?"":"ghost"}" data-a="lk" data-id="${p.id}">Like ${lk.length||""}</button><button class="btn sm ghost" data-a="cm" data-id="${p.id}">Comments ${cs.length||""}</button>${p.author_id===me.id||mod(p)?`<button class="btn sm ghost" data-a="pd" data-id="${p.id}">Delete</button>`:""}${mod(p)?`<button class="btn sm ghost" data-a="pin" data-id="${p.id}">${p.pinned?"Unpin":"Pin"}</button><button class="btn sm ghost" data-a="hid" data-id="${p.id}">${p.hidden?"Show":"Hide"}</button>${p.author_id!==me.id?`<button class="btn sm ghost" data-a="mute" data-id="${p.author_id}">Stop this person posting</button>`:""}`:""}</div>
  <div class="cms hide" id="cs${p.id}">${cs.map(com).join("")}<form class="row" data-cf="${p.id}" style="margin-top:6px"><input placeholder="Write a reply…" style="flex:1" required maxlength="1000"><button class="btn sm">Reply</button></form></div></div>`};
 el.innerHTML=`<div class="row" style="justify-content:space-between"><h2 style="margin:0">Community</h2><button class="btn sm ghost" id="cmr">Refresh</button></div><p class="lead">Ask about problems you face, share what worked, and help others. Extension officers answer here too.</p>
 ${ext&&!me.org_id?"":`<form class="card" id="cmf" style="margin-bottom:16px;display:grid;gap:10px"><textarea id="cmt" rows="3" maxlength="2000" required placeholder="What problem are you facing? Say the crop, what you see, and when it started."></textarea><div class="row"><select id="cmc" style="width:auto"><option value="">Crop (optional)</option>${opts(CROPS)}</select><input id="cmi" type="file" accept="image/*" multiple style="width:auto;max-width:260px"><button class="btn">Post</button></div><span class="mute" style="font-size:12px">Up to 3 pictures. Do not post private information.</span></form>`}
 <div id="cmfeed">${P2.map(card).join("")||`<p class="mute">No posts yet. Be the first to post.</p>`}</div>`;
 $("#cmr").onclick=communityV;
 if($("#cmf"))$("#cmf").onsubmit=async e=>{e.preventDefault();const fs=[...($("#cmi").files||[])].slice(0,3);toast("Posting…");let imgs=[];try{for(const f of fs)imgs.push(await uploadMedia(f,"media",1000))}catch(x){return toast("Picture upload failed: "+x.message)}
  if(await rq(sb.from("posts").insert({body:$("#cmt").value.trim(),crop:$("#cmc").value||null,images:imgs}),"Posted"))communityV()};
 el.onclick=async e=>{const b=e.target.closest("[data-a]");if(!b)return;const id=b.dataset.id,a=b.dataset.a,post=P2.find(x=>x.id===id);
  if(a==="cm")$("#cs"+id).classList.toggle("hide");
  else if(a==="lk"){const on=(cmLike[id]||[]).includes(me.id);if(await rq(on?sb.from("post_likes").delete().eq("post_id",id).eq("user_id",me.id):sb.from("post_likes").insert({post_id:id})))communityV()}
  else if(a==="pd"){if(confirm("Delete this post?")&&await rq(sb.from("posts").delete().eq("id",id),"Deleted"))communityV()}
  else if(a==="cd"){if(await rq(sb.from("comments").delete().eq("id",id),"Deleted"))communityV()}
  else if(a==="pin"){if(await rq(sb.from("posts").update({pinned:!post.pinned}).eq("id",id)))communityV()}
  else if(a==="hid"){if(await rq(sb.from("posts").update({hidden:!post.hidden}).eq("id",id)))communityV()}
  else if(a==="mute"){const why=prompt("Why? (only staff see this). This person will no longer be able to post or comment until you unblock them in Support desk.");if(why===null)return;await rq(sb.rpc("set_block",{uid:id,sc:"community",on_:true,why}),"This person can no longer post")}};
 el.onsubmit=async e=>{const f=e.target.closest("[data-cf]");if(!f)return;e.preventDefault();const v=f.querySelector("input").value.trim();if(v&&await rq(sb.from("comments").insert({post_id:f.dataset.cf,body:v})))communityV().then(()=>{const c=$("#cs"+f.dataset.cf);if(c)c.classList.remove("hide")})}}

/* ---- extension space home ---- */
const homeV3=homeV;homeV=function(){homeV3();if(roleKey()==="ext"&&$("#hpl")){const t=tickets.filter(x=>x.route==="ext");
 $("#hpl").innerHTML=[[t.filter(x=>x.status==="open").length,"waiting for an answer"],[t.filter(x=>x.assigned_to===me.id&&x.status!=="resolved").length,"yours"],[t.filter(x=>x.status==="resolved").length,"answered"]].map(k=>`<div class="card kpi"><b>${k[0]}</b><span>${k[1]}</span></div>`).join("");
 sb.rpc("ext_linked_spaces").then(r=>{const L=r.data||[];if($("#hbody"))$("#hbody").insertAdjacentHTML("beforeend",`<div class="card"><h3>Spaces you serve (${L.length})</h3>${L.map(x=>`<div class="note"><b>${esc(x.name)}</b> · ${x.members} people · ${x.plots} plots</div>`).join("")||`<p class="mute">No farm space has linked to you yet. Farm admins choose their extension space in Settings. Share your space name with them.</p>`}</div>`)})}};

/* ---- support desk: block people, internal notes, assign ---- */
const ticketRow0=ticketRow;ticketRow=function(t){let h=ticketRow0(t);if(t.created_by!==me.id&&(me.platform||me.agent||staff()))h=h.replace(/<\/div><\/div>$/,`<button class="btn sm ghost" data-bl="${t.created_by}|${t.route==="platform"?"support":"extension"}">Block this person</button></div></div>`);return h};
const bindTickets0=bindTickets;bindTickets=function(root,after){bindTickets0(root,after);root.querySelectorAll("[data-bl]").forEach(b=>b.onclick=async()=>{const[u,sc]=b.dataset.bl.split("|"),why=prompt("Why? (only staff see this). This person will not be able to send "+(sc==="support"?"support requests":"questions")+" until you unblock them.");if(why===null)return;if(await rq(sb.rpc("set_block",{uid:u,sc,on_:true,why}),"Blocked"))after()})};
const inboxV0=inboxV;inboxV=async function(){await inboxV0();const el=$("#v-inbox"),scs=me.platform?["support","extension","community"]:me.agent?["support"]:staff()?["extension","community"]:[];if(!scs.length)return;
 const lab={support:"support requests",extension:"extension questions",community:"posting in the community"};let html="";
 for(const sc of scs){const r=await sb.rpc("blocked_list",{sc}),L=r.data||[];html+=`<div class="card" style="margin-top:16px"><h3>Blocked from ${lab[sc]} (${L.length})</h3>${L.map(b=>`<div class="note">${esc(b.name)} · ${esc(b.email)} ${b.reason?"· "+esc(b.reason):""} <button class="btn sm ghost" data-ub="${b.user_id}|${sc}">Unblock</button></div>`).join("")||`<p class="mute">Nobody.</p>`}</div>`}
 el.insertAdjacentHTML("beforeend",html);el.querySelectorAll("[data-ub]").forEach(x=>x.onclick=async()=>{const[u,s]=x.dataset.ub.split("|");if(await rq(sb.rpc("set_block",{uid:u,sc:s,on_:false}),"Unblocked"))inboxV()})};
const drawThread1=drawThread;drawThread=async function(){await drawThread1();const t=tickets.find(x=>x.id===thr);if(!t||t.created_by===me.id||!(me.platform||me.agent||staff()))return;const hb=$("#hb");if(!hb)return;
 hb.insertAdjacentHTML("beforebegin",`<button class="btn sm ghost" id="tnote">Internal note</button>`+((me.platform||me.agent)&&t.route==="platform"?`<button class="btn sm ghost" id="tas">Assign to…</button>`:""));
 $("#tnote").onclick=async()=>{const x=prompt("Note for your team (the person who asked cannot see it):");if(!x)return;if(await rq(sb.from("ticket_messages").insert({ticket_id:thr,sender_id:me.id,sender_role:"note",body:x}),"Note saved"))drawThread()};
 if($("#tas"))$("#tas").onclick=async()=>{const r=await sb.rpc("support_team"),L=r.data||[];if(!L.length)return toast("No team members yet");const n=prompt("Assign to which person? Type the number:\n"+L.map((a,i)=>(i+1)+". "+a.name).join("\n")),a=L[(+n)-1];if(!a)return;if(await rq(sb.from("tickets").update({assigned_to:a.id,status:"assigned"}).eq("id",thr),"Assigned to "+a.name)){await extra();drawThread()}}};

/* ---- super admin: extension spaces, links and features per space ---- */
function featDialog(o){const d=$("#udlg"),f=o.features||{},ext=o.kind==="extension";d.innerHTML=`<div class="row" style="justify-content:space-between"><h3 style="margin:0">Features for ${esc(o.name)}</h3><button class="btn sm ghost" id="ux">Close</button></div>${FEATS.filter(([k])=>!(ext&&["market","qr","growth","dashboard","pest"].includes(k))).map(([k,l])=>`<label class="row" style="gap:8px;margin:6px 0;color:var(--ink)"><input type="checkbox" data-fk="${k}" ${f[k]===false?"":"checked"} style="width:auto"> ${l}</label>`).join("")}<p><button class="btn" id="fks">Save</button></p>`;d.showModal();$("#ux").onclick=()=>d.close();
 $("#fks").onclick=async()=>{const n={};d.querySelectorAll("[data-fk]").forEach(c=>{if(!c.checked)n[c.dataset.fk]=false});if(await rq(sb.rpc("platform_set_features",{oid:o.id,f:n}),"Features saved")){d.close();platV("spaces")}}}
const pSpaces0=pSpaces;pSpaces=async function(b){await pSpaces0(b);const ext=(pd.orgs||[]).filter(o=>o.kind==="extension");
 b.querySelectorAll("[data-o]").forEach(card=>{const o=pd.orgs.find(x=>x.id===card.dataset.o);if(!o)return;const row=document.createElement("div");row.className="row";row.style.marginTop="10px";
  row.innerHTML=`<span class="pill ${o.kind==="extension"?"pend":""}">${o.kind}</span>`+(o.kind==="farm"?`<label class="mute" style="margin:0">Extension space</label><select class="be" style="width:auto"><option value="">None</option>${opts(ext.map(x=>[x.id,x.name]),o.ext_org_id||"")}</select>`:"")+`<button class="btn sm ghost" data-ft>Features</button>`;card.appendChild(row);
  const sel=row.querySelector(".be");if(sel)sel.onchange=async()=>{if(await rq(sb.rpc("platform_link_ext",{oid:o.id,eid:sel.value||null}),"Linked"))platV("spaces")};row.querySelector("[data-ft]").onclick=()=>featDialog(o)});
 b.insertAdjacentHTML("afterbegin",`<form class="card f" id="cx" style="margin-bottom:14px"><h3 class="full">Create an extension space</h3>${fld("cxn","Name (for example Ministry of Agriculture, Luyengo)",`<input id="cxn" required>`)}${fld("cxe","Email of its first admin (they must have an account and no space yet)",`<input id="cxe" type="email" required>`)}<div class="full"><button class="btn">Create extension space</button></div></form>`);
 $("#cx").onsubmit=async e=>{e.preventDefault();if(await rq(sb.rpc("platform_create_ext_org",{org_name:$("#cxn").value,admin_email:$("#cxe").value}),"Extension space created"))platV("spaces")}};

/* ---- v11: support workers' space ---- */
NAV.agent=[["home","Home","home"],["inbox","Desk","inbox"],["support","Space","users"],["notes","Notices","bell"],["settings","Profile","user"]];
const viewV11=view;view=function(v){viewV11(v);const t=$("#tsp");if(t)t.classList.toggle("hide",!(me&&(me.agent||me.platform)))};
async function supportV(){const el=$("#v-support");if(!(me&&(me.agent||me.platform))){el.innerHTML="<h2>Support space</h2><p class='mute'>For the PlotTag support team.</p>";return}
 el.innerHTML="<h2>Support space</h2><p class='mute'>Loading…</p>";
 const T=tickets.filter(t=>t.route==="platform"&&t.created_by!==me.id),open=T.filter(t=>t.status!=="resolved"),
  [tm,bl]=await Promise.all([sb.rpc("support_team"),sb.rpc("blocked_list",{sc:"support"})]),team=tm.data||[],B=bl.data||[],bset=new Set(B.map(b=>b.user_id));
 const un=open.filter(t=>!t.assigned_to),by={};T.forEach(t=>{const k=t.created_by;(by[k]=by[k]||{id:k,name:t.by_name||"Unknown",email:t.by_email||"",n:0,last:t.created_at});by[k].n++;if(t.created_at>by[k].last)by[k].last=t.created_at});
 const people=Object.values(by).sort((a,b)=>b.last.localeCompare(a.last)).slice(0,30),cn=canned();
 el.innerHTML=`<h2>Support space</h2><p class="lead">Everything the support team needs to manage requests and decide who can write to you.</p>
 <div class="kpis"><div class="card kpi"><b>${un.length}</b><span>unassigned</span></div><div class="card kpi"><b>${open.filter(t=>t.assigned_to===me.id).length}</b><span>yours</span></div><div class="card kpi"><b>${T.filter(t=>t.status==="resolved").length}</b><span>resolved</span></div><div class="card kpi"><b>${B.length}</b><span>blocked</span></div></div>
 <div class="card" style="margin-top:12px"><div class="row" style="justify-content:space-between"><h3>Team workload</h3><button class="btn sm" id="sptake"${un.length?"":" disabled"}>Take the oldest waiting request</button></div>
  ${team.map(a=>`<div class="note"><b>${esc(a.name)}</b> · ${open.filter(t=>t.assigned_to===a.id).length} open request(s)</div>`).join("")||`<p class="mute">No team members yet. The super admin adds them in Platform admin, Support team.</p>`}</div>
 <div class="card" style="margin-top:12px"><h3>Who writes to you</h3><p class="mute">People who sent requests. Blocked people cannot send new support requests.</p>
  ${people.map(x=>`<div class="note" data-pp="${esc(x.name+" "+x.email).toLowerCase()}"><b>${esc(x.name)}</b> ${esc(x.email)} · ${x.n} request(s) <button class="btn sm ${bset.has(x.id)?"ghost":"red"}" data-bk="${x.id}|${bset.has(x.id)?0:1}">${bset.has(x.id)?"Unblock":"Block"}</button></div>`).join("")||`<p class="mute">No requests yet.</p>`}</div>
 <div class="card" style="margin-top:12px"><h3>Blocked (${B.length})</h3>${B.map(b=>`<div class="note">${esc(b.name||"")} · ${esc(b.email||"")} ${b.reason?"· "+esc(b.reason):""} <button class="btn sm ghost" data-ub2="${b.user_id}">Unblock</button></div>`).join("")||`<p class="mute">Nobody.</p>`}</div>
 <div class="card" style="margin-top:12px"><h3>My quick replies</h3><p class="mute">One per line. They appear in the Quick reply menu on this device.</p><textarea id="spcn" rows="6">${esc(cn.join("\n"))}</textarea><div class="row" style="margin-top:8px"><button class="btn sm" id="spcs">Save</button><button class="btn sm ghost" id="spcr">Reset to defaults</button></div></div>
 <div class="card" style="margin-top:12px"><h3>Answers for everyone</h3><p class="mute">Add a question and answer to the shared FAQ. The help assistant and the AI use it.</p><button class="btn sm" id="spkb">Add FAQ answer</button></div>`;
 $("#sptake").onclick=async()=>{const t=un.sort((a,b)=>a.created_at.localeCompare(b.created_at))[0];if(!t)return;if(await rq(sb.from("tickets").update({assigned_to:me.id,status:"assigned"}).eq("id",t.id),"Assigned to you")){await extra();supportV()}};
 el.querySelectorAll("[data-bk]").forEach(b=>b.onclick=async()=>{const[u,on]=b.dataset.bk.split("|");let why=null;if(on==="1"){why=prompt("Why? (only staff see this). This person will not be able to send support requests until you unblock them.");if(why===null)return}if(await rq(sb.rpc("set_block",{uid:u,sc:"support",on_:on==="1",why}),on==="1"?"Blocked":"Unblocked"))supportV()});
 el.querySelectorAll("[data-ub2]").forEach(b=>b.onclick=async()=>{if(await rq(sb.rpc("set_block",{uid:b.dataset.ub2,sc:"support",on_:false}),"Unblocked"))supportV()});
 $("#spcs").onclick=()=>{ls("plottag.canned",$("#spcn").value.split("\n").map(x=>x.trim()).filter(Boolean));toast("Saved")};
 $("#spcr").onclick=()=>{try{localStorage.removeItem("plottag.canned")}catch(e){}toast("Back to defaults");supportV()};
 $("#spkb").onclick=()=>kbDialog({},()=>{})}
const homeV11=homeV;homeV=function(){homeV11();if(roleKey()==="agent"&&$("#hbody")&&!$("#hsp")){$("#hbody").insertAdjacentHTML("beforeend",`<p id="hsp"><button class="btn sm" id="hspb">Open Support space</button></p>`);$("#hspb").onclick=()=>view("support")}};

/* ---- v11: import records from a CSV (file handler, share, ?v=import) ---- */
function csvRows(t){const R=[];let r=[],c="",q=false;for(let i=0;i<t.length;i++){const x=t[i];if(q){if(x==='"'){if(t[i+1]==='"'){c+='"';i++}else q=false}else c+=x}else if(x==='"')q=true;else if(x===","){r.push(c);c=""}else if(x==="\n"||x==="\r"){if(x==="\r"&&t[i+1]==="\n")i++;r.push(c);c="";if(r.some(z=>z!==""))R.push(r);r=[]}else c+=x}r.push(c);if(r.some(z=>z!==""))R.push(r);return R}
function importCsv(text){if(!me||admin&&me.role==="farmer"&&false)return 0;const R=csvRows(text);if(R.length<2)return toast("That file has no rows"),0;const H=R[0].map(x=>x.trim().toLowerCase()),ix=k=>H.indexOf(k);if(ix("plot")<0||ix("type")<0||ix("date")<0)return toast("This is not a PlotTag records file"),0;
 let n=0;const ok=["planting","input","harvest","note","scouting","irrigation","watering"];R.slice(1).forEach(r=>{const p=plots.find(x=>x.code===(r[ix("plot")]||"").trim());if(!p||(me.role==="farmer"&&p.owner_id&&p.owner_id!==me.id))return;const ty=(r[ix("type")]||"").trim().toLowerCase();if(!ty)return;const d=(r[ix("date")]||"").trim();if(!/^\d{4}-\d{2}-\d{2}$/.test(d))return;
  const it=(r[ix("item")]||"").replace(/^'/,"").trim(),nt=(r[ix("notes")]||"").replace(/^'/,"").trim();if(recs.some(z=>z.plot_id===p.id&&z.type===ty&&z.rec_date===d&&z.item===it))return;
  recs.unshift({id:crypto.randomUUID(),plot_id:p.id,type:ty,status:(r[ix("status")]||"done").trim()||"done",item:it,qty:+(r[ix("qty")]||0)||0,rec_date:d,safe_days:+(r[ix("safe_days")]||0)||0,notes:nt,created_by:me.id,sync:false});n++});
 if(n){cache();if(!net)regSync();refresh();if(net)push().then(refresh)}toast(n?n+" record(s) imported":"Nothing new to import (plot codes must match)");return n}
function importPick(){const i=document.createElement("input");i.type="file";i.accept=".csv,text/csv";i.onchange=async()=>{const f=i.files[0];if(f)importCsv(await f.text())};i.click()}
if("launchQueue"in window)launchQueue.setConsumer(async lp=>{if(!lp.files||!lp.files.length)return;const f=await lp.files[0].getFile(),go=async()=>{if(me&&plots)importCsv(await f.text());else setTimeout(go,800)};go()});
(function(){const u=new URLSearchParams(location.search);if(u.get("v")==="import"){const w=setInterval(()=>{if(me&&$("#app")&&!$("#app").classList.contains("hide")){clearInterval(w);importPick()}},800)}})();
