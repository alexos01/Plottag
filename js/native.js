/* Bridge between the web app and the Android/iOS app (Capacitor).
   In a normal browser NATIVE is false and everything falls back to web features. */
const NATIVE=!!(window.Capacitor&&Capacitor.isNativePlatform&&Capacitor.isNativePlatform());
const NP=NATIVE?Object.fromEntries(["App","SplashScreen","StatusBar","Geolocation","Filesystem","Share","LocalNotifications"].map(n=>[n,Capacitor.registerPlugin(n)])):{};
if(NATIVE){
 document.documentElement.classList.add("native");
 // One place to route every location request through the phone's own permission dialog.
 const geo={getCurrentPosition:(ok,no)=>NP.Geolocation.getCurrentPosition({enableHighAccuracy:true,timeout:15000}).then(ok,no||(()=>{}))};
 try{Object.defineProperty(navigator,"geolocation",{value:geo,configurable:true})}catch(e){}
 // Privacy and Terms open on the live site, in the phone's browser.
 document.addEventListener("click",e=>{const a=e.target.closest('a[href="privacy.html"],a[href="terms.html"]');if(a){e.preventDefault();window.open(SITE+a.getAttribute("href"),"_blank")}},true);
}

/* Save a file: downloads in a browser, opens the share sheet in the app. data = Blob or data: URL */
async function saveFile(name,data){
 const blob=typeof data==="string"?await(await fetch(data)).blob():data;
 if(!NATIVE){const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000);return true}
 try{const b64=await new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(String(r.result).split(",")[1]);r.onerror=no;r.readAsDataURL(blob)});
  const f=await NP.Filesystem.writeFile({path:name,data:b64,directory:"CACHE"});await NP.Share.share({title:name,files:[f.uri]});return true}
 catch(e){if(!/cancel/i.test(e.message||""))toast("Could not share the file: "+(e.message||e));return false}}

/* ---- phone notifications ---- */
const pushOn=()=>!!lg("plottag.push")&&(NATIVE||("Notification" in window&&Notification.permission==="granted"));
async function nativeNotify(){const r=await NP.LocalNotifications.requestPermissions();if(r.display!=="granted"){toast("Notifications are blocked. Turn them on in your phone settings.");return false}ls("plottag.push",1);toast("Job reminders are on");remind();return true}
/* Reminders at 7:00 on the day a planned job is due. Set on the phone, so they work without a signal. */
let remindT=0;
function remind(){if(!NATIVE)return;clearTimeout(remindT);remindT=setTimeout(async()=>{try{
 const old=await NP.LocalNotifications.getPending();if(old.notifications.length)await NP.LocalNotifications.cancel({notifications:old.notifications.map(n=>({id:n.id}))});
 if(!me||!pushOn())return;
 const list=recs.filter(r=>r.status==="planned"&&(r.created_by===me.id||(P(r.plot_id)||{}).owner_id===me.id)).map(r=>({r,at:new Date(r.rec_date+"T07:00:00")})).filter(x=>x.at>new Date()).sort((a,b)=>a.at-b.at).slice(0,50);
 if(list.length)await NP.LocalNotifications.schedule({notifications:list.map((x,i)=>({id:i+1,title:TL[x.r.type]+" today",body:[x.r.item,(P(x.r.plot_id)||{}).name].filter(Boolean).join(" · "),schedule:{at:x.at,allowWhileIdle:true}}))})}catch(e){logErr(e.message,"remind")}},1500)}

/* ---- status bar follows the theme ---- */
function nativeTheme(dark){if(NATIVE)NP.StatusBar.setStyle({style:dark?"DARK":"LIGHT"}).catch(()=>{})}

/* ---- QR reading: the browser's own reader if it has one, otherwise the bundled one (iPhone, older phones) ---- */
async function qrReader(){
 if("BarcodeDetector" in window){try{if((await BarcodeDetector.getSupportedFormats()).includes("qr_code")){const d=new BarcodeDetector({formats:["qr_code"]});return async v=>{const f=await d.detect(v);return f.length?f[0].rawValue:null}}}catch(e){}}
 if(!window.jsQR)await new Promise((ok,no)=>{const s=document.createElement("script");s.src="lib/jsqr.js";s.onload=ok;s.onerror=()=>no(new Error("scanner did not load"));document.head.appendChild(s)});
 const c=document.createElement("canvas"),x=c.getContext("2d",{willReadFrequently:true});
 return async v=>{const w=v.videoWidth,h=v.videoHeight;if(!w)return null;const s=Math.min(1,640/Math.max(w,h));c.width=w*s;c.height=h*s;x.drawImage(v,0,0,c.width,c.height);const r=jsQR(x.getImageData(0,0,c.width,c.height).data,c.width,c.height,{inversionAttempts:"dontInvert"});return r&&r.data?r.data:null}}

/* Go back one step. Returns false when there is nothing left to go back to. */
function goBack(){const d=[...document.querySelectorAll("dialog[open]")].pop();
 if(d){if(d.id==="dlg")closeDlg();else if(d.id!=="tosd")d.close();return true}
 if($("#drawer").classList.contains("open")){closeDrawer();return true}
 if(!me)return false;
 if($("#v-plots").classList.contains("open")&&!$("#v-plots").classList.contains("hide")&&matchMedia("(max-width:860px)").matches){$("#pback").click();return true}
 if(!$("#v-crops").classList.contains("hide")&&cropSel){cropSel=null;cropsV();return true}
 if($("#v-home").classList.contains("hide")){view("home");return true}return false}
if(NATIVE){NP.App.addListener("backButton",()=>{if(!goBack())NP.App.exitApp()});
 NP.App.addListener("resume",()=>{if(me){net=navigator.onLine;status();if(net)syncNow()}})}

/* Robot check in the apps: captcha.html on the live site, in a frame. The apps' own address is not one the key accepts. */
let capSet=null;
function nativeCaptcha(set){if(!capSet)addEventListener("message",e=>{const f=$("#captcha iframe");if(f&&e.source===f.contentWindow&&e.origin===new URL(SITE).origin&&e.data&&e.data.type==="plottag-captcha")capSet(String(e.data.token||""))});
 capSet=set;$("#captcha").innerHTML=`<iframe src="${esc(SITE)}captcha.html?${document.documentElement.dataset.mode}" title="Robot check" style="width:100%;height:72px;border:0"></iframe>`}
