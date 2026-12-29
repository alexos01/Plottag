// Copies the website into www/, the folder the Android and iOS apps are built from.
import { cpSync, rmSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const here = dirname(fileURLToPath(import.meta.url)), site = join(here, ".."), out = join(here, "www");
const cfg = readFileSync(join(site, "config.js"), "utf8");
if (!/PUBLIC_URL:\s*"https:\/\//.test(cfg)) throw new Error("Set PUBLIC_URL in config.js first. QR tags and email links in the app need the live address.");
rmSync(out, { recursive: true, force: true });
mkdirSync(join(out, "lib"), { recursive: true });
for (const f of ["index.html", "config.js", "privacy.html", "terms.html", "icon-192.png", "css", "js", "fonts", "img", "lib"]) cpSync(join(site, f), join(out, f), { recursive: true });
cpSync(join(here, "node_modules/@capacitor/core/dist/capacitor.js"), join(out, "lib/capacitor.js"));
const page = join(out, "index.html"), html = readFileSync(page, "utf8"), tag = '<script defer src="js/native.js"></script>';
if (!html.includes(tag)) throw new Error("index.html no longer loads js/native.js");
writeFileSync(page, html.replace(tag, '<script defer src="lib/capacitor.js"></script>\n' + tag).replace(/<meta http-equiv="Content-Security-Policy"[^>]*>\n?/, "").replace('<link rel="manifest" href="manifest.json">', ""));
console.log("www/ is ready");
