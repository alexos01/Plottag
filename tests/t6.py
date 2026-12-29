# Speed, sync, offline use and security of the app itself.
import sys,gzip
from t5 import *
B="""'"><xss-probe></xss-probe><i x-probe="1"""
SKIP={"id","kind","type","status","role","author_role","route","category","crop","terms_version","sender_role","plan","source","currency","join_code"}
def poison(v,k=""):
    if isinstance(v,dict):return {a:poison(b,a) for a,b in v.items()}
    if isinstance(v,list):return [poison(x,k) for x in v]
    if isinstance(v,str) and k not in SKIP and not k.endswith(("_id","_at","_date","_by","_to")) and k!="from":return ("https://x.supabase.co/a.jpg" if "url" in k or k=="images" else "")+B
    return v
def shut(pg):pg.evaluate("document.querySelectorAll('dialog[open]').forEach(d=>d.close())")
def xss(n,pg,sc):
    hit=set();chk=lambda w:hit.add(w) if pg.evaluate("document.querySelectorAll('xss-probe,[x-probe]').length") else None
    shut(pg);chk("start")
    for v in pg.evaluate("[...document.querySelectorAll('#tabs button[data-v]')].filter(b=>!b.classList.contains('hide')).map(b=>b.dataset.v)"):
        shut(pg);pg.evaluate("v=>view(v)",v);pg.wait_for_timeout(350);chk(v)
    if n=="xss platform":
        for t in pg.evaluate("PT.map(x=>x[0])"):pg.evaluate("t=>{view('plat');platV(t)}",t);pg.wait_for_timeout(350);chk("plat "+t)
    if pg.evaluate("plots.length"):
        for t in ["over","time","journal","guide"]:pg.evaluate("t=>pick(plots[0].id,t)",t);pg.wait_for_timeout(250);chk("plot "+t)
    if pg.evaluate("tickets.length"):pg.evaluate("openThread(tickets[0].id)");pg.wait_for_timeout(350);chk("ticket")
    ok(n+": text typed by other people can never become code",not hit,sorted(hit))
def sync(n,pg,sc):
    shut(pg);J=pg.evaluate
    ok("big farm: all 2,350 records arrive, not just the first 1,000",J("recs.length")==2350,J("recs.length"))
    J("(window.__READ=[],__DB.records[5].notes='edited',__DB.records[5].updated_at=new Date().toISOString(),syncNow())");pg.wait_for_timeout(300)
    ok("sync: downloads only what changed",sorted(x[0] for x in J("__READ"))==["changes","count"] and J("recs.find(r=>r.id===__DB.records[5].id).notes")=="edited",J("__READ"))
    J("(window.__READ=[],__DB.records.splice(9,1),syncNow())");pg.wait_for_timeout(300);ok("sync: a record deleted elsewhere disappears here",J("recs.length")==2349,J("recs.length"))
    J("(addRec({plot_id:'p1',type:'note',status:'done',item:'REFUSED',rec_date:today()}),addRec({plot_id:'p1',type:'note',status:'done',item:'Good one',rec_date:today()}))");pg.wait_for_timeout(500)
    ok("sync: one refused record does not block the others",J("__DB.records.some(r=>r.item==='Good one')&&!__DB.records.some(r=>r.item==='REFUSED')&&recs.some(r=>r.item==='REFUSED'&&!r.sync)"))
    J("(()=>{const o=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(v.length>200000)throw new Error('full');return o.call(this,k,v)};net=false;addRec({plot_id:'p1',type:'note',status:'done',item:'Offline work',rec_date:today()});Storage.prototype.setItem=o;net=true})()")
    ok("full phone storage: unsent work is still kept",J("JSON.parse(localStorage.getItem('plottag.p.u1')).some(r=>r.item==='Offline work')"));J("cache()")
    J("sessionStorage.setItem('hang','1')");pg.reload(wait_until="domcontentloaded");pg.wait_for_timeout(1500)
    ok("no answer from the server: the saved farm still opens",J("!document.querySelector('#app').classList.contains('hide')&&plots.length===1&&recs.some(r=>r.item==='Offline work')"))
    J("sessionStorage.removeItem('hang')");pg.reload(wait_until="domcontentloaded");pg.wait_for_timeout(1500);pg.on("dialog",lambda d:d.accept())
    J("recs=recs.filter(r=>r.sync);cache();document.querySelector('#out').click()");pg.wait_for_timeout(400);ok("sign out: farm data is removed from the phone",not J("Object.keys(localStorage).filter(k=>/plottag\\.(me|c|x|p)\\./.test(k))"),J("Object.keys(localStorage)"))
def csp(n,pg,sc):
    pg.evaluate("(()=>{const i=document.createElement('img');i.setAttribute('onerror','window.__bad=1');i.src='data:,x';document.body.append(i);const s=document.createElement('script');s.textContent='window.__bad=2';document.body.append(s)})()");pg.wait_for_timeout(400)
    ok("security policy: injected scripts do not run",pg.evaluate("window.__bad===undefined"))
def worker():
    OV={};DOWN=set()
    class H(Quiet):
        def do_GET(s):
            p=s.path.split("?")[0].lstrip("/") or "index.html"
            if p in DOWN:s.send_response(503);s.end_headers();return
            f=os.path.join(ROOT,*p.split("/"))
            if not os.path.isfile(f):s.send_response(404);s.end_headers();return
            b=OV.get(p) or open(f,"rb").read();e='"%d"'%hash(b)
            if s.headers.get("If-None-Match")==e:s.send_response(304);s.send_header("ETag",e);s.end_headers();return
            s.send_response(200);s.send_header("Content-Type",s.guess_type(f));s.send_header("ETag",e);s.send_header("Content-Length",str(len(b)));s.end_headers();s.wfile.write(b)
    h=ThreadingHTTPServer(("127.0.0.1",0),H);threading.Thread(target=h.serve_forever,daemon=True).start();u="http://127.0.0.1:%d/"%h.server_address[1]
    with sync_playwright() as p:
        b=browser(p);c=b.new_context();c.route(lambda x:"127.0.0.1" not in x,lambda r:r.abort());g=c.new_page();E=[];g.on("pageerror",lambda e:E.append(str(e)))
        def go(w=800):g.goto(u,wait_until="domcontentloaded");g.wait_for_timeout(w)
        go(4000);c.set_offline(True);go();ok("offline: the app opens with no signal",g.is_visible("#asubmit") and g.is_enabled("#asubmit"));c.set_offline(False)
        for f in ("js/theme.js","js/features.js"):OV[f]=open(os.path.join(ROOT,*f.split("/")),"rb").read()+("\nwindow.__%s=2;"%f[3:6]).encode()
        DOWN.add("js/app.js");go(7500);go(300);ok("update: a broken download never mixes old and new files",g.evaluate("window.__the===undefined&&window.__fea===undefined"))
        DOWN.clear();g.evaluate("navigator.serviceWorker.ready");go(7500);go(300);ok("update: a new version arrives by itself",g.evaluate("window.__the===2&&window.__fea===2"),g.evaluate("[window.__the,window.__fea]"))
        ok("service worker: no page errors",not E,E);b.close()
    h.shutdown()
if __name__=="__main__":
    part=sys.argv[1] if len(sys.argv)>1 else "all";errs=[]
    if part in("xss","all"):
        pl=S("admin");pl["db"]["profiles"][0].update(org_id=None,role="platform");pl["platform"]=True
        A={"farmer":S("farmer"),"admin":S("admin"),"buyer":S("market"),"extension":S("admin","extension"),"platform":pl}
        for k,v in A.items():
            v["db"]["ticket_messages"]=[{"id":"m1","ticket_id":t["id"],"sender_id":"u9","sender_role":"user","body":"x","created_at":now} for t in v["db"]["tickets"]]
            v["db"].update(notices=[{"id":"n1","org_id":None,"title":"x","body":"x","created_at":now}],notifications=[{"id":"a1","user_id":v["uid"],"title":"x","body":"x","url":"./","created_at":now,"read_at":None}],listings=[{"id":"l1","org_id":"f1","org_name":"x","crop":"Tomato","note":"x","qty_kg":1,"status":"available","available_from":"2026-01-01"}],market_orders=[{"id":"o1","buyer_id":"u3","buyer_name":"x","buyer_phone":"x","org_id":"f1","crop":"Tomato","message":"x","reply":"x","qty_kg":1,"status":"open","created_at":now}],global_contacts=[{"id":"g1","name":"x","specialty":"x","phone":"x","area":"x"}],app_errors=[{"id":1,"msg":"x","ctx":"x","ver":"x","count":1,"last_seen":now}],help_events=[{"id":1,"question":"x","outcome":"bad","created_at":now}],audit_log=[{"id":1,"actor_name":"x","action":"x","target":"x","detail":"x","created_at":now}],invoices=[{"id":"i1","org_id":"f1","plan":"basic","reference":"x","payer_ref":"x","status":"submitted","amount":1,"currency":"SZL","created_at":now}],orgs_all=[{"id":"f1","name":"x","kind":"farm","members":1,"plots":1,"records":1,"plan":"free","billing_status":"trial","created_at":now}])
            v["db"]={k2:poison(x,k2) for k2,x in v["db"].items()}
        errs+=run({"xss "+k:v for k,v in A.items()},xss)
    if part in("sync","all"):
        big=S("farmer");big["db"]["records"]=[{"id":"r%05d"%i,"org_id":"f1","plot_id":"p1","type":"note","status":"done","item":"Work %d"%i,"qty":0,"rec_date":(datetime.date.today()-datetime.timedelta(days=i%300)).isoformat(),"safe_days":0,"notes":"","created_by":"u1","updated_at":(datetime.datetime(2026,1,1)+datetime.timedelta(minutes=i*5)).isoformat()+"Z"} for i in range(2350)]
        errs+=run({"sync":big},sync);errs+=run({"csp":S("farmer")},csp);errs=[e for e in errs if "Content Security Policy" not in e and "content security" not in e.lower()]
        worker()
    print("\nPASSED",sum(R),"of",len(R));print("PAGE ERRORS",errs)
