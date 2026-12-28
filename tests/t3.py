from lib import *
import os
R=[]
def ok(n,c,i=""):
    R.append(c);print(("PASS " if c else "FAIL ")+n,"" if c else i)
js=lambda pg,s:pg.evaluate(s)
def signup(n,pg,sc):
    pg.on("dialog",lambda d:d.accept())
    pg.evaluate("setMode('up')")
    ok("signup: consent row visible",js(pg,"!document.querySelector('#tosrow').classList.contains('hide')"))
    ok("signup: privacy+terms links",js(pg,"[...document.querySelectorAll('#tosrow a')].map(a=>a.getAttribute('href')).join()")=="privacy.html,terms.html")
    pg.fill("#ae","new@x.com");pg.fill("#ap","Passw0rd!x");pg.fill("#an","New Person")
    pg.click("#asubmit");pg.wait_for_timeout(400)
    ok("signup: blocked without consent",js(pg,"document.querySelector('#toast').textContent").startswith("Please read and accept"),js(pg,"document.querySelector('#toast').textContent"))
    ok("signup: no signUp call made",js(pg,"!window.__SIGNUP"))
    pg.check("#tos");pg.click("#asubmit");pg.wait_for_timeout(500)
    if sc.get("cap"):
        ok("captcha: blocks without token",("robot" in js(pg,"document.querySelector('#toast').textContent")) and js(pg,"!window.__SIGNUP"),js(pg,"document.querySelector('#toast').textContent"))
        ok("captcha: container present",js(pg,"!!document.querySelector('#captcha')"))
        pg.evaluate("capTok='tok123'");pg.click("#asubmit");pg.wait_for_timeout(500)
        ok("captcha: token passed to Supabase",js(pg,"__SIGNUP&&__SIGNUP.options.captchaToken")=="tok123")
    else:
        ok("signup: sends terms version in metadata",js(pg,"__SIGNUP&&__SIGNUP.options.data.terms_version")=="1.0",js(pg,"JSON.stringify(window.__SIGNUP)"))
        ok("signup: tells user to verify email",("email" in js(pg,"document.querySelector('#toast').textContent")))
def tos(n,pg,sc):
    pg.on("dialog",lambda d:d.accept())
    pg.evaluate("document.querySelectorAll('dialog[open]').forEach(d=>d.close())")
    pg.evaluate("me.terms_version=null;tosCheck()");pg.wait_for_timeout(500)
    ok("tos: dialog opens for user who has not accepted",js(pg,"document.querySelector('#tosd').open"))
    ok("tos: has both links",js(pg,"document.querySelectorAll('#tosd a').length")>=2)
    pg.screenshot(path=os.path.join(SHOTS,"tos.png"))
    pg.click("#tosa");pg.wait_for_timeout(300)
    ok("tos: cannot continue without ticking",js(pg,"document.querySelector('#tosd').open"))
    pg.check("#tosc");pg.click("#tosa");pg.wait_for_timeout(1200)
    ok("tos: accept_terms RPC called with version",js(pg,"__RPC.some(r=>r[0]==='accept_terms'&&r[1].v==='1.0')"))
    ok("tos: dialog closed after accept",js(pg,"!document.querySelector('#tosd').open"))
    pg.wait_for_timeout(500)
    ok("permissions: dialog follows terms acceptance",js(pg,"document.querySelector('#permd').open"))
    ok("permissions: dialog lists location, camera, notifications",all(w in js(pg,"document.querySelector('#permd').innerText") for w in ["ocation","amera","otification"]),js(pg,"document.querySelector('#permd').innerText"))
    pg.screenshot(path=os.path.join(SHOTS,"perm.png"))
    pg.click("#permok");pg.wait_for_timeout(500)
    ok("permissions: continue closes and remembers",js(pg,"!document.querySelector('#permd').open")and js(pg,"!!localStorage.getItem('plottag.perm.'+me.id)"))
def uploadfail(n,pg,sc):
    pg.evaluate("sel='p1';view('plots')");pg.wait_for_timeout(800)
    pg.set_input_files("#pphf",os.path.join(HERE,"t.png"));pg.wait_for_timeout(1500)
    t=js(pg,"document.querySelector('#toast').textContent")
    ok("photo failure: clear message pointing at SQL 09",("09" in t) and ("not saved" in t.lower()),t)
def platform(n,pg,sc):
    pg.on("dialog",lambda d:d.accept("Test Ext Space") if d.type=="prompt" else d.accept())
    pg.evaluate("view('plat')");pg.wait_for_timeout(2500)
    t=js(pg,"document.querySelector('#v-plat').innerText")
    ok("super admin: console loads",len(t)>40,t[:100])
    ok("super admin: tabs",all(w in t for w in ["Overview","Spaces","Support team"]),t[:300])
    tabs=js(pg,"[...document.querySelectorAll('#v-plat button')].map(b=>b.innerText).join('|')")
    print("   platform buttons:",tabs[:300])
    pg.screenshot(path=os.path.join(SHOTS,"plat.png"),full_page=True)
def blockedpost(n,pg,sc):
    pg.evaluate("view('community')");pg.wait_for_timeout(1200)
    pg.fill("#cmt","hello");pg.click("#cmf button.btn");pg.wait_for_timeout(1200)
    t=js(pg,"document.querySelector('#toast').textContent")
    ok("blocked poster: server error shown, no crash",("blocked" in t.lower()),t)
errs=[]
errs+=run({"signup":{"nosession":True,"uid":"x","db":{}}},signup)
errs+=run({"signup_cap":{"nosession":True,"uid":"x","db":{},"cap":True}},signup)
errs+=run({"tos":S("farmer",askperm=True)},tos)
f=S("admin",uploadFail="new row violates row-level security policy");errs+=run({"upfail":f},uploadfail)
pl=S("farmer");pl["db"]["profiles"]=[prof("u1","farmer",None)];pl["platform"]=True
errs+=run({"platform":pl},platform)
print("\nPASSED",sum(R),"of",len(R));print("PAGE ERRORS",errs)
