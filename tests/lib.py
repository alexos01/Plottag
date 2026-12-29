import json,datetime
from playwright.sync_api import sync_playwright
import os,tempfile,threading,functools
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
HERE=os.path.dirname(os.path.abspath(__file__))
ROOT=os.path.dirname(HERE)
FAKE=open(os.path.join(HERE,'fake.js'),encoding='utf8').read()
SHOTS=os.path.join(tempfile.gettempdir(),'plottag-shots')
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*a):pass
def serve():
    # a real local web server, so fonts and scripts load the way they do on the live site
    h=ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Quiet,directory=ROOT));threading.Thread(target=h.serve_forever,daemon=True).start()
    return h,"http://127.0.0.1:%d"%h.server_address[1]
def browser(p):
    # Playwright's own Chromium if installed, otherwise the Edge or Chrome already on this computer
    for kw in ({},{'channel':'msedge'},{'channel':'chrome'}):
        try:return p.chromium.launch(args=['--no-proxy-server'],**kw)  # a school or office proxy can stall local pages
        except Exception as e:last=e
    raise last
CFG="window.PLOTTAG_CONFIG={SUPABASE_URL:'https://x.supabase.co',SUPABASE_ANON_KEY:'k',CAPTCHA_PROVIDER:'',CONTACT_EMAIL:'a@b.c'}"
now=datetime.datetime.utcnow().isoformat()+"Z"
def db(kind="farm",role="admin"):
    ext={"id":"e1","name":"Luyengo Extension","kind":"extension","features":{},"join_code":"EXT1"}
    farm={"id":"f1","name":"Luyengo Farm","kind":"farm","ext_org_id":"e1","features":{"market":False,"pest":False},"join_code":"ABC123","plan":"free","about":""}
    org=ext if kind=="extension" else farm
    return {"organizations":[org,ext] if kind=="farm" else [ext],
     "plots":[] if kind=="extension" else [{"id":"p1","org_id":"f1","code":"P-001","name":"Tomato block","crop":"Tomato","area_m2":120,"owner_id":"u1","soil":"loam","photo_url":None,"created_at":now}],
     "records":[] if kind=="extension" else [{"id":"r1","plot_id":"p1","type":"planting","status":"done","item":"Tomato","qty":0,"rec_date":(datetime.date.today()-datetime.timedelta(days=11)).isoformat(),"safe_days":0,"notes":"","created_by":"u1"}],
     "extension_contacts":[{"id":"c1","name":"Officer Dlamini","phone":"+26876000000","org_id":org["id"]}],"global_contacts":[],"notices":[],
     "tickets":[{"id":"t1","subject":"Cannot login","category":"app","route":"platform","status":"open","created_by":"u9","by_name":"Thandi","by_email":"t@x.com","created_at":now},
                {"id":"t2","subject":"Tomato leaves curling","category":"crop","route":"ext","status":"open","created_by":"u7","by_name":"Sipho","by_email":"s@x.com","created_at":now}],
     "ticket_messages":[],"app_settings":[],
     "kb_articles":[{"id":"k1","question":"Where can I buy seed in Luyengo?","answer":"Buy certified seed at the Luyengo agro shop next to the campus gate.","org_id":"f1","status":"approved","helpful":0,"unhelpful":0},
                    {"id":"k2","question":"How do I join the farm?","answer":"Ask your admin for the join code.","org_id":None,"status":"approved","helpful":0,"unhelpful":0}],
     "posts":[{"id":"po1","org_id":org["id"],"author_id":"u1","author_name":"Sipho","author_role":"farmer","body":"My tomato leaves are curling. Any advice?","images":["https://x.supabase.co/img1.jpg"],"pinned":False,"hidden":False,"created_at":now},
              {"id":"po2","org_id":org["id"],"author_id":"u2","author_name":"Officer D","author_role":"officer","body":"Check for whitefly under the leaves.","images":[],"pinned":True,"hidden":False,"created_at":now}],
     "comments":[{"id":"cm1","post_id":"po1","author_id":"u2","author_name":"Officer D","author_role":"officer","body":"Looks like leaf curl virus.","created_at":now}],
     "post_likes":[],"library_items":[{"id":"l1","org_id":"e1","title":"Tomato spacing","kind":"video","url":"https://www.youtube.com/watch?v=dQw4w9WgXcQ","body":"How to space tomatoes","crop":"Tomato","is_public":True,"created_at":now}],
     "blocks":[],"team":[{"id":"a1","name":"Agent Ann"},{"id":"a2","name":"Agent Bo"}],"extspaces":[{"id":"e1","name":"Luyengo Extension"}]}
def prof(uid,role,org,extra=None):
    p={"id":uid,"full_name":"Test "+role,"role":role,"org_id":org,"email":uid+"@x.com","phone":"+26876111111","terms_version":"1.0","terms_accepted_at":now}
    p.update(extra or {});return p
def run(scenarios,fn,w=1280,h=900):
    # The browser program itself sometimes dies on small computers. Repeat that one user once and say so. Failed checks are never repeated.
    errs=[]
    for name,sc in scenarios.items():
        try:errs+=run1({name:sc},fn,w,h)
        except Exception as e:
            if "crashed" not in str(e):raise
            print("NOTE the test browser crashed during",name,"- running that user again");errs+=run1({name:sc},fn,w,h)
    return errs
def run1(scenarios,fn,w,h):
    errs=[];httpd,base=serve()
    with sync_playwright() as p:
        for name,sc in scenarios.items():
            b=browser(p)
            c=b.new_context(viewport={"width":w,"height":h},permissions=["geolocation"],service_workers="block")
            c.route("**/lib/supabase.js",lambda r:r.fulfill(body="",content_type="text/javascript"))
            body=CFG+(";window.PLOTTAG_CONFIG.CAPTCHA_PROVIDER='turnstile';window.PLOTTAG_CONFIG.CAPTCHA_SITE_KEY='1x0000'" if sc.get("cap") else "")
            c.route("**/config.js",lambda r,q=None,b=body:r.fulfill(body=b,content_type="text/javascript"))
            c.route("**/*",lambda r:r.fallback())
            c.add_init_script("window.__SC="+json.dumps(sc)+";"+FAKE+";try{if(!window.__SC.askperm)localStorage.setItem('plottag.perm.'+window.__SC.uid,JSON.stringify(1))}catch(e){}")
            c.route(lambda u:u.startswith("http") and "x.supabase.co" in u,lambda r:r.fulfill(status=200,body="",content_type="image/png"))
            pg=c.new_page();pg.on("pageerror",lambda e,n=name:errs.append(n+": "+str(e)))
            pg.on("console",lambda m,n=name:errs.append(n+" console: "+m.text) if m.type=="error" and "supabase" not in m.text and "Failed to load resource" not in m.text else None)
            pg.set_default_timeout(8000);pg.goto(base+"/index.html",wait_until="domcontentloaded");pg.wait_for_timeout(3600)
            fn(name,pg,sc)
            c.close();b.close()
    httpd.shutdown()
    return errs
def S(role,kind="farm",**kw):
    d=db(kind,role);uid={"farmer":"u1","admin":"u1","officer":"u2","market":"u3"}.get(role,"u1")
    org="e1" if kind=="extension" else "f1"
    d["profiles"]=[prof(uid,role,org)]
    sc={"uid":uid,"email":uid+"@x.com","db":d};sc.update(kw);return sc
