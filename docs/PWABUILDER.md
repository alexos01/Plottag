# Turning PlotTag into Android and iOS apps with PWABuilder

PWABuilder wraps the website (a PWA) as store-ready apps. The site already has `manifest.json`, icons (including maskable), screenshots, shortcuts and a service worker (`sw.js`).

## 1. Check the website first
1. Make sure the site is live over HTTPS (GitHub Pages is) and sign-in works.
2. Open https://www.pwabuilder.com, paste your site address (for example `https://[yourname].github.io/Plottag/`) and click **Start**.
3. The report should show: manifest found, service worker found, HTTPS. Fix anything red. Useful green extras: icons, screenshots, shortcuts.
4. Use Chrome DevTools, Lighthouse, “Progressive Web App” to double-check.

## 2. Android (Google Play)
1. In PWABuilder click **Package for stores**, then **Android**. Fill in: package ID (for example `com.yourname.plottag`), app name, version `1.0.0`, and let PWABuilder create the signing key (**download and keep the key file and its passwords safe**: you need the same key for every update).
2. Download the zip. It contains the `.aab` (for Google Play), an `.apk` (to test on your phone) and `assetlinks.json` instructions.
3. Create a Google Play Console account (one-time fee, about US$25). Create the app, upload the `.aab`, add the store text, the screenshots from `screenshots/`, a privacy policy address (your site’s `privacy.html` once a lawyer has reviewed it), and complete the content questions.
4. **Hide the browser address bar (important).** Android trusted-web apps only hide it when your site proves it belongs to the app, using `https://[origin]/.well-known/assetlinks.json`. On a GitHub *project* page (`yourname.github.io/Plottag/`) you cannot put a file at the origin’s `/.well-known/`. Two ways round it: (a) create a repo named `[yourname].github.io` and put `.well-known/assetlinks.json` there (add an empty file called `.nojekyll` so the folder is published), or (b) use a custom domain for the site. Without this the app still works but shows a small address bar.

## 3. iOS (App Store)
1. In PWABuilder choose **iOS**. Enter a bundle ID (for example `com.yourname.plottag`) and download the project.
2. You need a Mac with Xcode and an Apple Developer Program account (about US$99 a year). Follow the `README` inside the download to open the project, set your team, and test on an iPhone.
3. Apple can reject apps that are only a wrapper around a website. Add real value: make sure the app works offline, uses push notifications and the camera (QR scanning), and describe those features in the review notes. Be ready to answer review questions.
4. Notes for iPhone: push notifications work in the packaged app and when the site is added to the Home Screen; QR scanning with the in-app camera depends on the iOS version (the app falls back to typing the code).

## 4. Updating
- Change the website and push to GitHub. Packaged apps load the live site, so most changes appear without a store update.
- Nothing to bump on release: `sw.js` notices changed files by itself. People get a new version the second time they open the app after you publish.
- Only repackage and resubmit when you change the app name, icons, permissions or package settings.

## 5. Checklist before submitting
- [ ] `config.js` has the real Supabase URL and anon key (no `PASTE_` text).
- [ ] Email confirmation link returns to the sign-in page (SETUP step 3).
- [ ] Privacy notice and terms reviewed and linked.
- [ ] Contact details in `config.js` are correct.
- [ ] Real logo replaces the placeholder icons; screenshots are from the live app.
- [ ] Tested on a low-end Android phone and an iPhone.

## v10 manifest items
Added: protocol_handlers, share_target, note_taking, edge_side_panel, related_applications, file_handlers, scope_extensions, plus background/periodic sync in sw.js. Intentionally skipped: widgets and iarc_rating_id (need a widget template and an IARC rating from the store questionnaire; add after publishing).
