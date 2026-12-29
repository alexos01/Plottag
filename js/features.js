/* PlotTag: jobs, crop library, crop timeline and calculators. Uses the tables and helpers in index.html. */
Object.assign(ICON,{check:'<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M8.500 12.200l2.500 2.500 4.700-5"/>',calc:'<rect x="5" y="3" width="14" height="18" rx="3"/><path d="M9 7.500h6M9 12h.01M12 12h.01M15 12h.01M9 16h.01M12 16h.01M15 16h.01"/>',bug:'<path d="M8 9a4 4 0 018 0v6a4 4 0 01-8 0z"/><path d="M12 12v7M4 13h4M16 13h4M5 7l3 2M19 7l-3 2M5 19l3-2M19 19l-3-2"/>'});
Object.assign(TILEI,{tasks:"check",crops:"leaf"});
NAV.farmer=[["home","Home","home"],["plots","Plots","leaf"],["tasks","To do","check"],["community","Community","chat"],["settings","Profile","user"]];

/* ---- jobs ---- */
function jobHints(){return plots.map(p=>({p,s:growState(p)})).filter(x=>["sprout","check","failed"].includes(x.s.mode)||(x.s.mode==="grow"&&x.s.f>=.95))}
function tasksV(){const el=$("#v-tasks"),t=today(),wk=addDays(t,7),up=recs.filter(r=>r.status==="planned").sort((a,b)=>a.rec_date.localeCompare(b.rec_date)),
 G=[["Overdue",up.filter(r=>r.rec_date<t)],["Today",up.filter(r=>r.rec_date===t)],["Next 7 days",up.filter(r=>r.rec_date>t&&r.rec_date<=wk)],["Later",up.filter(r=>r.rec_date>wk)]],hints=jobHints();
 el.innerHTML=`<div class="top" style="margin-bottom:6px"><h2 style="margin:0">To do</h2><button class="btn sm" id="tadd">Add job</button></div><p class="lead">Planned work on your plots. Tick a job when it is done and it goes in the plot’s journal.</p>
 ${hints.length?`<div class="sech"><h3>Check on these plots</h3></div>${hints.map(x=>`<button class="opt" data-hp="${x.p.id}"><b>${esc(x.p.name||x.p.code)} · ${esc(x.p.crop)}</b><br><span class="mute">${esc(x.s.text)}</span></button>`).join("")}`:""}
 ${G.filter(g=>g[1].length).map(([n,L])=>`<div class="sech"><h3>${n}</h3><span class="chip ${n==="Overdue"?"bad":"dim"}">${L.length}</span></div><div class="card tasks">${L.map(taskRow).join("")}</div>`).join("")||`<div class="card"><b>Nothing planned</b><p class="mute" style="margin:4px 0 0">Add watering, spraying or harvest days, and they will be listed here by date.</p></div>`}`;
 $("#tadd").onclick=()=>jobDialog();bindDone(el);el.querySelectorAll("[data-hp]").forEach(b=>b.onclick=()=>pick(b.dataset.hp))}
function jobDialog(){if(!plots.length)return toast("Add a plot first");const d=$("#udlg");
 d.innerHTML=`<div class="top"><h3 style="margin:0">Add a job</h3><button class="btn sm ghost" id="ux">Close</button></div><form class="f" id="jbf" style="margin-top:14px">${fld("jbp","Plot",`<select id="jbp">${opts(plots.map(p=>[p.id,p.name||p.code]),sel)}</select>`,"full")}${fld("jbt","What",`<select id="jbt">${opts(Object.entries(TL),"irrigation")}</select>`)}${fld("jbd","When",`<input id="jbd" type="date" required value="${addDays(today(),1)}" min="${today()}">`)}${fld("jbi","Details",`<input id="jbi" required placeholder="For example: water the top beds">`,"full")}<div class="full"><button class="btn wide">Add job</button></div></form>`;
 d.showModal();$("#ux").onclick=()=>d.close();
 $("#jbf").onsubmit=e=>{e.preventDefault();addRec({plot_id:$("#jbp").value,type:$("#jbt").value,status:"planned",item:$("#jbi").value.trim(),rec_date:$("#jbd").value,safe_days:$("#jbt").value==="input"?7:0});d.close();toast("Job added")}}
function addRec(o){recs.unshift({id:crypto.randomUUID(),qty:0,safe_days:0,notes:"",created_by:me.id,sync:false,...o});cache();if(!net)regSync();refresh();if(net)push().then(refresh)}

/* ---- crop timeline (same numbers as the growth view: GERM and KB) ---- */
const stageDays=c=>{const k=KB[c],g=GERM[c]||[5,10],at=f=>Math.round(g[0]+f*(k.d[1]-g[0]));
 return[["Sowing",0,g[0]-1,"Sow into moist soil and record the planting date."],["Germination",g[0],Math.max(g[1],at(.08)),`Sprouts usually appear after ${g[0]} to ${g[1]} days. Log a germination check.`],["Young seedling",Math.max(g[1],at(.08))+1,at(.25),"Scout often. Small plants are the easiest to lose."],["Vegetative growth",at(.25)+1,at(.55),`Watch for ${k.pests.slice(0,2).map(x=>x.split("|")[0].toLowerCase()).join(" and ")}.`],["Flowering and bulking",at(.55)+1,at(.8),`Watch for ${k.dis[0].split("|")[0].toLowerCase()}.`],["Ripening and harvest",at(.8)+1,k.d[1],`Harvest is usually ${k.d[0]} to ${k.d[1]} days after planting. Check safe-harvest dates first.`]]};
const dShort=d=>new Date(d+"T12:00").toLocaleDateString(undefined,{day:"numeric",month:"short"});
function timeline(c,planted){if(!KB[c])return `<p class="mute">No timeline for this crop yet.</p>`;const day=planted?Math.floor((new Date(today())-new Date(planted))/864e5):null;
 return `<ol class="tl">${stageDays(c).map(([n,a,b,t],i,all)=>{const last=i===all.length-1,st=day==null?"":day>b&&!last?"done":day>=a?"now":"next",w=x=>Math.floor(x/7)+1;
  return `<li class="${st}"><div class="step"><div class="top"><b>${n}</b>${st?`<span class="chip ${st==="now"?"":"dim"}">${{done:"Done",now:"Now",next:"Upcoming"}[st]}</span>`:""}</div><span class="mute">${planted?dShort(addDays(planted,a))+" to "+dShort(addDays(planted,b)):w(a)===w(b)?"Week "+w(a):"Weeks "+w(a)+" to "+w(b)}</span><p>${esc(t)}</p></div></li>`}).join("")}</ol>`}
function plotTimeline(p){const pl=recs.filter(r=>r.plot_id===p.id&&r.type==="planting"&&r.status==="done").sort((a,b)=>b.rec_date.localeCompare(a.rec_date))[0];
 $("#ptl").innerHTML=(pl?`<p class="mute" style="margin:0 0 14px">Planted ${dShort(pl.rec_date)}. Dates are typical, not exact.</p>`:`<div class="note">Log a planting to see dates for this plot. This is the usual timeline.</div>`)+timeline(p.crop,pl&&pl.rec_date)}

/* ---- crop library, pests and diseases ---- */
let cropSel=null;
const near=n=>PW.some(x=>x.n>0&&String(x.item||"").toLowerCase().includes(n.toLowerCase()));
const bgImg=(root,attr,title)=>root.querySelectorAll(`[${attr}]`).forEach(e=>wiki(title(e.getAttribute(attr))).then(w=>{if(w.img&&e.isConnected)e.style.backgroundImage=`url("${encodeURI(w.img)}")`}));
function openCrop(c){cropSel=c;keepCrop=true;view("crops");keepCrop=false}
let keepCrop=false;
function cropsV(){const el=$("#v-crops");if(cropSel)return cropPage(el,cropSel);
 el.innerHTML=`<h2>Crops</h2><p class="lead">Growing times, soil needs, pests and diseases for each crop.</p><input id="cq" type="search" placeholder="Search a crop, pest or disease" aria-label="Search a crop, pest or disease">
 <button class="opt" id="ccalc" style="margin:14px 0"><b>Mixing and fertiliser calculator</b><br><span class="mute">Work out how much to use on your plot from the label rate</span></button><div class="cgrid" id="cg"></div>`;
 const draw=()=>{const q=$("#cq").value.trim().toLowerCase(),L=CROPS.filter(c=>!q||[c,...KB[c].pests,...KB[c].dis].join(" ").toLowerCase().includes(q));
  $("#cg").innerHTML=L.map(c=>`<button class="crop" data-c="${esc(c)}"><span class="ph" data-ci="${esc(c)}"></span><span class="pb"><b>${esc(c)}</b><span>${KB[c].d[0]} to ${KB[c].d[1]} days</span></span></button>`).join("")||`<p class="mute">Nothing matches. Try another word, or ask in Help.</p>`;
  $("#cg").querySelectorAll("[data-c]").forEach(b=>b.onclick=()=>openCrop(b.dataset.c));bgImg($("#cg"),"data-ci",c=>KB[c].wk||c)};
 draw();$("#cq").oninput=draw;$("#ccalc").onclick=()=>calcDialog()}
function cropPage(el,c){const k=KB[c],list=(L,kind)=>L.map(s=>{const[n,t]=s.split("|");return `<button class="crop" data-pn="${esc(n)}" data-pt="${esc(t||n)}" data-pk="${kind}"><span class="ph" data-ci="${esc(t||n)}">${near(n)?`<span class="chip bad">Seen nearby</span>`:""}</span><span class="pb"><span>${kind}</span><b>${esc(n)}</b></span></button>`}).join("");
 el.innerHTML=`<div class="phead"><button class="ib" id="cback" aria-label="Back to crops">${svg("back")}</button><h2>${esc(c)}</h2></div><div class="chero" data-ci="${esc(k.wk||c)}" role="img" aria-label="${esc(c)}"></div>
 <div class="chips" style="margin:0 0 16px"><span>Harvest ${k.d[0]} to ${k.d[1]} days</span><span>Best at ${k.t[0]} to ${k.t[1]}°C</span><span>Soil pH ${k.ph[0]} to ${k.ph[1]}</span><span>About ${k.w} mm water a week</span>${k.tender?"<span>Frost tender</span>":""}</div><p id="ctx" class="mute"></p><div class="note ok">${esc(k.tip)}</div>
 <div class="sech"><h3>Pests and diseases</h3></div><div class="cgrid">${list(k.pests,"Pest")}${list(k.dis,"Disease or disorder")}</div>
 <div class="sech"><h3>From sowing to harvest</h3></div>${timeline(c)}`;
 $("#cback").onclick=()=>{cropSel=null;cropsV();scrollTo({top:0})};bgImg(el,"data-ci",t=>t);wiki(k.wk||c).then(w=>{if($("#ctx")&&w.txt)$("#ctx").textContent=w.txt.slice(0,320)+(w.txt.length>320?"…":"")});
 el.querySelectorAll("[data-pn]").forEach(b=>b.onclick=()=>pestSheet(c,b.dataset.pn,b.dataset.pt,b.dataset.pk))}
async function pestSheet(c,n,t,kind){const mine=plots.filter(p=>p.crop===c),d=$("#help");
 d.innerHTML=hx(esc(n))+`<div class="chero" id="psi" style="margin-top:14px"></div><p id="pst" class="mute">Loading…</p>${mine.length?`<form id="psf" style="margin-bottom:10px"><label for="psp">Seen it on your ${esc(c)}?</label><div class="row" style="flex-wrap:nowrap"><select id="psp">${opts(mine.map(p=>[p.id,p.name||p.code]))}</select><button class="btn" style="flex:none">Log it</button></div></form>`:""}<button class="btn ghost wide" id="psa">Ask a person about this</button><p class="mute" style="font-size:13px;margin:12px 0 0">Photo and text from Wikipedia. Confirm with an extension officer before you spray.</p>`;
 bindHx();if(!d.open)d.showModal();
 if($("#psf"))$("#psf").onsubmit=e=>{e.preventDefault();addRec({plot_id:$("#psp").value,type:"pest",status:"done",item:n,rec_date:today()});d.close();toast(n+" logged in the journal")};
 $("#psa").onclick=()=>{helpTicket();if($("#ts"))$("#ts").value=n+" on "+c;if($("#tc"))$("#tc").value="crop"};
 const w=await wiki(t);if(!$("#pst"))return;$("#pst").textContent=w.txt?w.txt.slice(0,460)+(w.txt.length>460?"…":""):"No description available offline.";if(w.img)$("#psi").style.backgroundImage=`url("${encodeURI(w.img)}")`;else $("#psi").remove()}
cropInfo=openCrop;

/* ---- calculators: arithmetic only. The rate always comes from the label, a soil test or an officer ---- */
const fertKg=(rate,pct,m2)=>rate*(m2/1e4)/(pct/100);
const sprayMix=(rate,per,tank)=>rate*tank/per;
const nice=n=>!isFinite(n)?"–":n>=100?Math.round(n).toLocaleString():n>=10?n.toFixed(1):n.toFixed(2);
function calcDialog(){const d=$("#udlg"),p=P(sel);
 d.innerHTML=`<div class="top"><h3 style="margin:0">Calculator</h3><button class="btn sm ghost" id="ux">Close</button></div><div class="seg" style="margin:14px 0"><button type="button" id="k1" aria-selected="true">Fertiliser</button><button type="button" id="k2" aria-selected="false">Spray mix</button></div>
 <form class="f" id="kfert">${fld("k_a","Plot size (m²)",`<input id="k_a" type="number" min="0" step="any" value="${p?p.area_m2:""}">`)}${fld("k_r","Nutrient needed (kg per hectare)",`<input id="k_r" type="number" min="0" step="any">`)}${fld("k_p","Nutrient in the bag (%)",`<input id="k_p" type="number" min="0" max="100" step="any" placeholder="First number on the bag is N">`)}${fld("k_b","Bag size (kg)",`<input id="k_b" type="number" min="0" step="any" value="50">`)}</form>
 <form class="f hide" id="kspray">${fld("k_l","Label rate (ml or g)",`<input id="k_l" type="number" min="0" step="any">`)}${fld("k_w","For this much water (L)",`<input id="k_w" type="number" min="0" step="any" value="10">`)}${fld("k_t","Your sprayer holds (L)",`<input id="k_t" type="number" min="0" step="any" value="16">`,"full")}</form>
 <div class="note ok" style="margin-top:16px"><span class="mute">You need</span><div class="res" id="k_o">–</div><span class="mute" id="k_n"></span></div><p class="mute" style="font-size:13px;margin:10px 0 0">Take the rate from the product label, a soil test or your extension officer. PlotTag only does the sum.</p>`;
 let fert=true;const v=i=>parseFloat($(i).value),go=()=>{if(fert){const kg=fertKg(v("#k_r"),v("#k_p"),v("#k_a")),ok=kg>0&&isFinite(kg);$("#k_o").textContent=ok?nice(kg)+" kg":"–";$("#k_n").textContent=ok&&v("#k_b")>0?"That is "+nice(kg/v("#k_b"))+" bags":"of fertiliser for the whole plot"}else{const m=sprayMix(v("#k_l"),v("#k_w"),v("#k_t")),ok=m>0&&isFinite(m);$("#k_o").textContent=ok?nice(m)+" ml or g":"–";$("#k_n").textContent="for one full sprayer"}};
 const tab=f=>{fert=f;$("#k1").setAttribute("aria-selected",f);$("#k2").setAttribute("aria-selected",!f);$("#kfert").classList.toggle("hide",!f);$("#kspray").classList.toggle("hide",f);go()};
 $("#k1").onclick=()=>tab(true);$("#k2").onclick=()=>tab(false);d.querySelectorAll("form").forEach(f=>{f.oninput=go;f.onsubmit=e=>e.preventDefault()});$("#ux").onclick=()=>d.close();go();d.showModal()}

/* ---- hook into the app ---- */
const viewF=view;view=function(v){if(v==="crops"&&!keepCrop)cropSel=null;viewF(v);if(v==="tasks"&&!$("#v-tasks").classList.contains("hide"))tasksV();if(v==="crops"&&!$("#v-crops").classList.contains("hide"))cropsV()};
const refreshF=refresh;refresh=function(){refreshF();if(!$("#v-tasks").classList.contains("hide"))tasksV();remind()};
const roleUIF=roleUI;roleUI=function(){roleUIF();const mk=me.role==="market",farm=!!me.org_id&&!mk&&!(org&&org.kind==="extension");document.querySelector('#tabs [data-v="tasks"]').classList.toggle("hide",!farm);document.querySelector('#tabs [data-v="crops"]').classList.toggle("hide",mk);["plots","bill"].forEach(v=>{if(!featView(v))document.querySelector(`#tabs [data-v="${v}"]`).classList.add("hide")})};
const detailF=detail;detail=function(){const p=P(sel);if(p)plotTimeline(p);return detailF()};

boot();
