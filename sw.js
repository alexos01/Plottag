// PlotTag service worker: opens the app from the phone first, updates it in the background, shows push notifications.
// You do not need to change anything here when you release. The worker notices changed files by itself.
const CACHE = "plottag-shell";
const CORE = ["./", "config.js", "manifest.json", "offline.html", "icon-192.png", "lib/supabase.js", "css/app.css", "fonts/dm-sans.woff2", "js/theme.js", "js/native.js", "js/app.js", "js/features.js", "img/login.jpg"];
const LATER = ["img/watering-1.jpg", "lib/qrcode.js", "lib/jsqr.js", "lib/jszip.min.js", "img/scene-bg.jpg", "img/soil.jpg", "icon-512.png"]; // needed offline, but not to open
const saver = () => { const c = navigator.connection; return !!(c && (c.saveData || /2g/.test(c.effectiveType || ""))); };
const good = (r) => r && r.ok && !r.redirected;

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE.map((u) => new Request(u, { cache: "no-cache" })))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => clients.claim()));
});

// Ask the server whether any app file changed. All changed files are swapped together, only once every one has arrived,
// so a dropped connection can never leave half of an old version and half of a new one.
let checking = null, checked = 0;
function update(force) {
  if (checking) return checking;
  if (!force && Date.now() - checked < 6e5) return Promise.resolve();
  checking = (async () => {
    const c = await caches.open(CACHE), have = (await c.keys()).map((r) => r.url), base = self.registration.scope;
    const urls = [...new Set(CORE.map((u) => new URL(u, base).href).concat(have))];
    const fresh = await Promise.all(urls.map((u) => fetch(u, { cache: "no-cache" }).then((r) => [u, r])));
    const core = new Set(CORE.map((u) => new URL(u, base).href)), changed = [];
    for (const [u, r] of fresh) {
      if (!good(r)) { if (core.has(u)) throw new Error("incomplete"); continue; }
      const old = await c.match(u), body = await r.clone().arrayBuffer(); // also makes sure the whole file arrived
      const tag = (x) => x.headers.get("ETag") || x.headers.get("Last-Modified");
      if (!old || !tag(r) || tag(old) !== tag(r) || !body.byteLength) changed.push([u, r]);
    }
    await Promise.all(changed.map(([u, r]) => c.put(u, r)));
    checked = Date.now();
    if (!saver()) for (const u of LATER) if (!(await c.match(u))) await fetch(u).then((r) => good(r) && c.put(u, r));
  })().catch(() => {}).finally(() => { checking = null; });
  return checking;
}

self.addEventListener("fetch", (e) => {
  const r = e.request, u = new URL(r.url), page = r.mode === "navigate";
  if (r.method !== "GET" || u.origin !== location.origin || !u.href.startsWith(self.registration.scope)) return; // never touch API calls
  const path = u.href.slice(self.registration.scope.length).split(/[?#]/)[0], app = page && (path === "" || path === "index.html");
  if (page && !app) { e.respondWith(fetch(r).catch(() => caches.match("offline.html"))); return; } // privacy, terms, captcha
  e.respondWith((async () => {
    const c = await caches.open(CACHE), hit = await c.match(app ? "./" : r, { ignoreSearch: app });
    if (hit) return hit;
    try {
      const res = await fetch(r);
      if (good(res) && res.status === 200 && !u.search) e.waitUntil(c.put(r, res.clone()).catch(() => {}));
      return res;
    } catch (x) { return app ? (await c.match("offline.html")) || Response.error() : Response.error(); }
  })());
  if (app) e.waitUntil(new Promise((ok) => setTimeout(ok, 5000)).then(() => update())); // after the page has had the connection to itself
});

self.addEventListener("push", (e) => {
  let d = {};
  try { d = e.data.json(); } catch (_) { d = { title: "PlotTag", body: e.data ? e.data.text() : "" }; }
  e.waitUntil(self.registration.showNotification(d.title || "PlotTag", { body: d.body || "", icon: "icon-192.png", badge: "icon-192.png", tag: d.tag, data: { url: d.url || "./" } }));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  let url = new URL((e.notification.data && e.notification.data.url) || "./", self.registration.scope).href;
  if (!url.startsWith(self.registration.scope)) url = self.registration.scope; // a notification may only open PlotTag itself
  e.waitUntil(clients.matchAll({ type: "window", includeUncontrolled: true }).then((cs) => {
    for (const c of cs) { if ("focus" in c) { c.navigate(url); return c.focus(); } }
    return clients.openWindow(url);
  }));
});

// Background Sync: when the phone gets signal back, ask the open app to upload saved records.
// If the app is closed, show a notification so one tap opens it and uploads them.
self.addEventListener("sync", (e) => {
  if (e.tag !== "plottag-sync") return;
  e.waitUntil(clients.matchAll({ type: "window", includeUncontrolled: true }).then((cs) => {
    if (cs.length) { cs.forEach((c) => c.postMessage({ type: "sync" })); return; }
    return self.registration.showNotification("PlotTag", { body: "You are back online. Tap to upload your saved records.", icon: "icon-192.png", data: { url: "./" } }).catch(() => {});
  }));
});
// Periodic Background Sync: refresh the app files now and then so it opens fast and up to date.
self.addEventListener("periodicsync", (e) => { if (e.tag === "plottag-refresh") e.waitUntil(update(true)); });
