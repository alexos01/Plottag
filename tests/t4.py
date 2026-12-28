# v12: themes, jobs, crop library, timeline, calculator, QR fallback, phone layout, native app bridge
from lib import *
R=[]
def ok(n,c,i=""):
    R.append(bool(c));print(("PASS " if c else "FAIL ")+n,"" if c else i)
js=lambda pg,s:pg.evaluate(s)
def day(n):return (datetime.date.today()+datetime.timedelta(days=n)).isoformat()
def seed(sc):
    sc["db"]["records"]+=[{"id":"j%d"%i,"plot_id":"p1","type":t,"status":"planned","item":n,"qty":0,"rec_date":day(d),"safe_days":0,"notes":"","created_by":"u1"} for i,(t,n,d) in enumerate([("irrigation","Water top beds",-1),("input","Compost",0),("harvest","First pick",30)])]
    return sc
def web(n,pg,sc):
    pg.evaluate("document.querySelectorAll('dialog[open]').forEach(d=>d.close())")
    bg=lambda:js(pg,"getComputedStyle(document.body).backgroundColor")
    pg.evaluate("ls('plottag.theme',{mode:'light'});applyTheme()");ok("theme: white background",bg()=="rgb(255, 255, 255)",bg())
    pg.evaluate("ls('plottag.theme',{mode:'dark'});applyTheme()");ok("theme: black background",bg()=="rgb(0, 0, 0)",bg())
    low=js(pg,"""(()=>{const lum=h=>{const c=[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255).map(v=>v<=.03928?v/12.92:((v+.055)/1.055)**2.4);return .2126*c[0]+.7152*c[1]+.0722*c[2]},full=h=>h.length===4?'#'+[...h.slice(1)].map(x=>x+x).join(''):h,out=[];
     for(const mode of ['light','dark'])for(const pal of Object.keys(PAL)){ls('plottag.theme',{mode,pal});applyTheme();const g=k=>full(getComputedStyle(document.documentElement).getPropertyValue(k).trim()),cr=(a,b)=>{const x=lum(g(a)),y=lum(g(b));return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)};
      for(const [a,b] of [['--ink','--bg'],['--mute','--bg'],['--mute','--sunk'],['--mute','--soft'],['--on','--leaf'],['--leaf','--soft'],['--leaf','--bg'],['--bad','--badsoft'],['--sun','--sunsoft']]){const v=cr(a,b);if(v<4.5)out.push([mode,pal,a,b,v.toFixed(2)])}}return out})()""")
    ok("theme: text contrast is 4.5:1 or better everywhere",not low,str(low))
    pg.evaluate("ls('plottag.theme',{mode:'light'});applyTheme();view('home')")
    ok("home: jobs shown",js(pg,"document.querySelectorAll('#v-home .task').length")==3)
    pg.click("#bnav [data-v=tasks]");pg.wait_for_timeout(300)
    t=js(pg,"document.querySelector('#v-tasks').innerText")
    ok("jobs: grouped by date",all(w in t for w in["Overdue","Today","Later"]),t)
    ok("jobs: germination hint",js(pg,"!!document.querySelector('#v-tasks [data-hp]')"))
    pg.click("#v-tasks [data-done=j0]");pg.wait_for_timeout(700)
    ok("jobs: tick saves as done",js(pg,"__DB.records.find(r=>r.id==='j0').status")=="done")
    pg.click("#tadd");pg.fill("#jbi","Weed rows");pg.fill("#jbd",day(3));pg.click("#jbf button.btn");pg.wait_for_timeout(700)
    ok("jobs: new job saved",js(pg,"__DB.records.some(r=>r.item==='Weed rows'&&r.status==='planned')"))
    pg.evaluate("view('plots')");pg.wait_for_timeout(200)
    ok("phone: plot list first, detail hidden",js(pg,"!!document.querySelector('.plot').offsetParent&&!document.querySelector('#dwrap').offsetParent"))
    pg.click(".plot");pg.wait_for_timeout(300)
    ok("phone: detail opens",js(pg,"!document.querySelector('.plist').offsetParent&&!!document.querySelector('#dh').offsetParent"))
    pg.click("#ptabs [data-t=time]")
    ok("timeline: six stages, one current",js(pg,"document.querySelectorAll('#ptl li').length")==6 and js(pg,"document.querySelectorAll('#ptl li.now').length")==1)
    ok("timeline: no gaps or overlaps for any crop",js(pg,"CROPS.every(c=>stageDays(c).every((s,i,a)=>s[2]>=s[1]&&(!i||s[1]===a[i-1][2]+1)))"),js(pg,"JSON.stringify(CROPS.map(c=>[c,stageDays(c).map(s=>[s[1],s[2]])]))"))
    pg.click("#ptabs [data-t=over]");pg.click("#ggl");pg.wait_for_timeout(300)
    ok("growth view button opens the journal",js(pg,"!!document.querySelector('#jf').offsetParent&&document.querySelector('#jt').value==='germination'"))
    ok("back: detail, then home, then nothing",js(pg,"[goBack(),!!document.querySelector('.plot').offsetParent,goBack(),!document.querySelector('#v-home').classList.contains('hide'),goBack()].join()")=="true,true,true,true,false")
    pg.evaluate("view('crops')");ok("crops: all listed",js(pg,"document.querySelectorAll('#cg .crop').length===CROPS.length"))
    pg.fill("#cq","armyworm");ok("crops: search finds by pest",js(pg,"document.querySelector('#cg').innerText").startswith("Maize"))
    pg.fill("#cq","");pg.click("#cg [data-c=Tomato]");pg.click("[data-pn=Whitefly]");pg.click("#psf button");pg.wait_for_timeout(700)
    ok("pests: logged on the plot",js(pg,"__DB.records.some(r=>r.type==='pest'&&r.item==='Whitefly'&&r.plot_id==='p1')"))
    ok("calculator: sums",js(pg,"[fertKg(100,20,1000),sprayMix(30,10,16)].join()")=="50,48")
    pg.evaluate("calcDialog()");pg.fill("#k_r","100");pg.fill("#k_p","20");pg.fill("#k_a","1000")
    ok("calculator: shows kg and bags",js(pg,"document.querySelector('#k_o').innerText+document.querySelector('#k_n').innerText")=="50.0 kgThat is 1.00 bags",js(pg,"document.querySelector('#k_o').innerText+document.querySelector('#k_n').innerText"))
    pg.evaluate("document.querySelector('#udlg').close()")
    r=js(pg,"""(async()=>{delete window.BarcodeDetector;const read=await qrReader(),u=qrDraw(P('p1')),c=document.querySelector('#qrc'),v=document.createElement('video');v.muted=true;v.srcObject=c.captureStream(10);await v.play();const g=c.getContext('2d');for(let i=0;i<20;i++){g.fillRect(0,0,1,1);const x=await read(v);if(x)return [x,u];await new Promise(r=>setTimeout(r,100))}return [null,u]})()""")
    ok("QR: bundled reader decodes a real tag",r[0]==r[1] and "?p=p1" in r[1],str(r))
    wide=[]
    for v in ["home","plots","tasks","crops","learn","community","settings","alerts","dash","ext","notes"]:
        pg.evaluate(f"view('{v}')");pg.wait_for_timeout(250)
        if js(pg,"document.documentElement.scrollWidth>innerWidth"):wide.append(v)
    ok("phone: no screen scrolls sideways",not wide,str(wide))
NAT="""window.__N=[];window.Capacitor={isNativePlatform:()=>true,registerPlugin:n=>new Proxy({},{get:(t,m)=>a=>{__N.push([n,m,a]);return Promise.resolve({getPending:{notifications:[]},requestPermissions:{display:'granted'},checkPermissions:{location:'granted',display:'granted'},writeFile:{uri:'file:///x'},getCurrentPosition:{coords:{latitude:-26.5,longitude:31.2}}}[m]||{})}})};"""
def native(n,pg,sc):
    pg.evaluate("document.querySelectorAll('dialog[open]').forEach(d=>d.close())")
    called=lambda p,m:js(pg,f"__N.filter(x=>x[0]==='{p}'&&x[1]==='{m}').length")
    ok("native: status bar follows theme",called("StatusBar","setStyle")>0);ok("native: back button wired",called("App","addListener")==2)
    ok("native: no service worker",js(pg,"navigator.serviceWorker?navigator.serviceWorker.getRegistrations().then(r=>r.length):0")==0)
    ok("native: QR and email links use the live site",js(pg,"SITE")=="https://live.example/app/" and js(pg,"qrDraw(P('p1'))")=="https://live.example/app/?p=p1")
    pg.evaluate("document.querySelector('#csv').click()");pg.wait_for_timeout(400);ok("native: export opens the share sheet",called("Filesystem","writeFile")==1 and called("Share","share")==1)
    pg.evaluate("enablePush()");pg.wait_for_timeout(1900)
    L=js(pg,"__N.filter(x=>x[1]==='schedule').map(x=>x[2].notifications.map(n=>n.body))")
    # a job due today is only included before 7:00
    ok("native: reminders set for future jobs only",L and "First pick · Tomato block" in L[-1] and not any("Water top beds" in x for x in L[-1]),str(L))
    ok("native: location uses the phone plugin",js(pg,"new Promise(r=>navigator.geolocation.getCurrentPosition(g=>r(g.coords.latitude)))")==-26.5)
    ok("native: browser-only buttons hidden",js(pg,"getComputedStyle(document.querySelector('#pdf')).display")=="none")
    ok("native: robot check comes from the live site",js(pg,"nativeCaptcha(()=>{}),document.querySelector('#captcha iframe').src").startswith("https://live.example/app/captcha.html"))
    ok("native: robot check ignores messages from elsewhere",js(pg,"(()=>{let got=null;nativeCaptcha(t=>got=t);dispatchEvent(new MessageEvent('message',{origin:'https://evil.example',data:{type:'plottag-captcha',token:'x'}}));return got})()") is None)
    pg.clock.set_fixed_time(datetime.datetime.combine(datetime.date.today(),datetime.time(0,30)))
    ok("dates: just after midnight it is already the new day",js(pg,"today()")==day(0),js(pg,"today()"))
    ok("dates: planted just after midnight is day 0",js(pg,"(()=>{recs=[{plot_id:'p1',type:'planting',status:'done',rec_date:today()}];return growState(P('p1')).day})()")==0)
errs=[];errs+=run({"web":seed(S("farmer"))},web,390,844)
import lib
lib.FAKE=NAT+lib.FAKE;lib.CFG=lib.CFG.replace("CONTACT_EMAIL","PUBLIC_URL:'https://live.example/app/',CONTACT_EMAIL")
errs+=run({"native":seed(S("farmer"))},native,390,844)
print("\nPASSED",sum(R),"of",len(R));print("PAGE ERRORS",errs)
