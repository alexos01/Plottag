# Opens every tab as every kind of user, on a phone and on a computer, and checks the Learn tab with the starter material.
import re,sys
from lib import *
R=[]
def ok(n,c,i=""):R.append(bool(c));print("PASS" if c else "FAIL",n,"" if c else str(i)[:400])
SQL=open(os.path.join(ROOT,'supabase','sql','10_learning_starter.sql'),encoding='utf8').read()
un=lambda s:None if s=='null' else s[1:-1].replace("''","'")
ITEMS=[dict(zip(("title","kind","url","body","crop"),map(un,re.findall(r"null|'(?:[^']|'')*'",l)))) for l in SQL.splitlines() if l.startswith("  ('")]
def lib_(sc):
    sc["db"]["library_items"]=[{**x,"id":"s%d"%i,"org_id":None,"is_public":True,"created_at":now} for i,x in enumerate(ITEMS)];return sc
BAD=r"undefined|NaN|\[object|Loading…|Invalid Date"
def look(pg,v):
    return pg.evaluate("""([v,bad])=>{const e=document.querySelector('#v-'+v),t=e?e.innerText.trim():'';if(!e||e.classList.contains('hide'))return 'did not open';if(t.length<12)return 'empty: '+t;const m=t.match(new RegExp(bad));if(m)return 'shows '+m[0]+': '+t.slice(Math.max(0,m.index-60),m.index+40);const w=document.documentElement;return w.scrollWidth>w.clientWidth+1?'scrolls sideways':''}""",[v,BAD])
def tabs(n,pg,sc):
    shut=lambda:pg.evaluate("document.querySelectorAll('dialog[open]').forEach(d=>d.close())")
    shut();T=pg.evaluate("[...document.querySelectorAll('#tabs button[data-v]')].filter(b=>!b.classList.contains('hide')).map(b=>b.dataset.v)");bad={}
    for v in T:
        shut();pg.evaluate("v=>document.querySelector(`#tabs [data-v=\"${v}\"]`).click()",v);pg.wait_for_timeout(700);r=look(pg,v)
        if r:bad[v]=r
    ok(f"{n}: {len(T)} menu tabs open ({' '.join(T)})",T and not bad,bad)
    if n.startswith("platform"):
        bad={}
        P=pg.evaluate("PT.map(x=>x[0])")
        for t in P:
            pg.evaluate("t=>{view('plat');platV(t)}",t);pg.wait_for_timeout(700);r=look(pg,"plat")
            if r:bad[t]=r
        ok(f"{n}: {len(P)} super admin sections open",not bad,bad)
def learn(n,pg,sc):
    pg.evaluate("document.querySelectorAll('dialog[open]').forEach(d=>d.close());view('learn')");pg.wait_for_timeout(800)
    ok("learn: all starter items show with a link",pg.evaluate("document.querySelectorAll('#lg .lcard a[href^=\"https://\"]').length")==len(ITEMS)>10)
    pg.select_option("#lf","Onion");ok("learn: crop filter",pg.evaluate("document.querySelectorAll('#lg .lcard').length")==sum(x["crop"]=="Onion" for x in ITEMS))
    if pg.query_selector("#lfm"):
        pg.fill("#lt","Test guide");pg.select_option("#lk","article");pg.fill("#lu","https://example.org/guide");pg.fill("#lb","About it");pg.click("#lfm button.btn:not([type=button])");pg.wait_for_timeout(800)
        L=pg.evaluate("__DB.library_items.filter(x=>x.title==='Test guide')");ok("learn: super admin can publish with the form",len(L)==1 and L[0]["is_public"] and L[0]["org_id"] is None,L)
if __name__=="__main__":
    pl=S("admin");pl["db"]["profiles"][0].update(org_id=None,role="platform");pl["platform"]=True
    A={"farmer":S("farmer"),"admin":S("admin"),"officer":S("officer"),"buyer":S("market"),"extension":S("admin","extension"),"platform":pl}
    # the full rows the real database functions return
    A["extension"]["db"]["extspaces"]=[{"id":"f1","name":"Luyengo Farm","members":4,"plots":2}]
    pl["db"]["team"]=[{"user_id":"a1","full_name":"Agent Ann","email":"ann@x.com","open_cases":1}]
    size=sys.argv[1] if len(sys.argv)>1 else "all";errs=[]
    if size in("phone","all"):errs+=run({k+" phone":lib_(v) for k,v in A.items()},tabs,360,780)
    if size in("wide","all"):errs+=run({k+" wide":lib_(v) for k,v in A.items()},tabs,1280,900);errs+=run({"learn":pl},learn)
    print("\nPASSED",sum(R),"of",len(R));print("PAGE ERRORS",errs)
