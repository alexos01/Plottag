// PlotTag service worker: offline app shell, push notifications. Bump VERSION when you release.
const VERSION = "plottag-v5";
const CORE = ["./", "index.html", "config.js", "manifest.json", "offline.html", "icon-192.png", "icon-512.png", "lib/supabase.js", "lib/jszip.min.js", "lib/qrcode.js", "lib/jsqr.js", "css/app.css", "fonts/dm-sans.woff2", "js/native.js", "js/features.js", "img/watering-1.jpg", "img/scene-bg.jpg", "img/soil.jpg"];
self.addEventListener("install", (e) => { e.waitUntil(caches.open(VERSION).then((c) => c.addAll(CORE).catch(() => {})).then(() => self.skipWaiting())); });
self.addEventListener("activate", (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => clients.claim())); });
self.addEventListener("fetch", (e) => {
  const r = e.request;
  if (r.method !== "GET") return;
  const u = new URL(r.url);
  if (u.origin !== location.origin) return; // never cache API calls
  e.respondWith(
    fetch(r).then((res) => { if (res.ok) { const c = res.clone(); caches.open(VERSION).then((x) => x.put(r, c)).catch(() => {}); } return res; })
      .catch(() => caches.match(r).then((m) => m || (r.mode === "navigate" ? caches.match("index.html").then((i) => i || caches.match("offline.html")) : undefined)))
  );
});
self.addEventListener("push", (e) => {
  let d = {};
  try { d = e.data.json(); } catch (_) { d = { title: "PlotTag", body: e.data ? e.data.text() : "" }; }
  e.waitUntil(self.registration.showNotification(d.title || "PlotTag", { body: d.body || "", icon: "icon-192.png", badge: "icon-192.png", tag: d.tag, data: { url: d.url || "./" } }));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || "./", self.registration.scope).href;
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
self.addEventListener("periodicsync", (e) => {
  if (e.tag === "plottag-refresh") e.waitUntil(caches.open(VERSION).then((c) => c.addAll(["index.html", "config.js", "manifest.json", "css/app.css", "js/native.js", "js/features.js"])).catch(() => {}));
});
