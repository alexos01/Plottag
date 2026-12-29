# PlotTag

Field records and crop guidance for smallholder vegetable farmers, starting in Luyengo, Eswatini.
Scan a QR tag on a field stake, see the plot, log what you did and what you plan to do, and get weather alerts, crop guidance and extension contacts.

This is the **web app** (hosted free on GitHub Pages, installable on a phone). The same code builds the Android and iPhone apps in `mobile/`: see **docs/MOBILE_APPS.md**.

## What it does

| Area | Features |
|---|---|
| Plots | Onboarding form (location, soil, drainage, water, crop, photo), QR tag per plot, download all QR codes, print sheet |
| Growth view | Animated seed, germination and growth stages from the planting date, germination check, preview slider, live weather sky |
| Journal | Log or plan planting, germination, spraying, watering, pests, soil tests, harvests. Works offline and syncs later |
| Guidance | Soil, drainage, rotation, frost, heat, rain and disease-weather advice per crop. Real pest and crop photos from Wikipedia |
| People | Five roles: super admin, farm admin (owner), farmer, extension officer, market buyer. Plus visitor mode (read-only via QR) |
| Market | Farm admins list produce; approved buyers browse it, see its records, and send requests or open demands. Admins see demand against supply |
| Look | White theme and black theme (or same as phone), five highlight colours, large text, role-based home screen and bottom bar |
| Jobs | To do list by date, tick to finish, checks that are due on each plot, reminders in the phone apps |
| Crop library | Crop pages with a sowing-to-harvest timeline, pests and diseases with photos, log a sighting on a plot, fertiliser and spray-mix calculator |
| Help | Search and written FAQ, then a free Ollama-powered AI assistant (daily limit), then a real person with tickets and escalation |
| Learning | Answers your team writes become FAQ entries the app and the AI reuse. Average days to harvest, germination, yield and safe-harvest days are learned from real records. Pest watch warns about pests other farms report. App errors are collected for fixing |
| App stores | `manifest.json`, icons, screenshots and a service worker are ready for PWABuilder (Android and iOS). See `docs/PWABUILDER.md` |
| Alerts | In-app alerts and phone push: watering, frost, heat, rain, due jobs, germination checks, harvest windows, notices |
| Money | Plans and invoices with manual payment confirmation. **Free for everyone while billing is switched off** |
| Super admin console | Overview, a Requests inbox (support, buyers, payments), full user management (edit, move, suspend, reset password, delete), spaces, support team, billing and plans, settings, activity log |
| Support desk | The super admin and added support agents answer requests in the app, with quick replies and call/WhatsApp buttons |

## Repo layout

```
index.html                  Page markup only
js/app.js                   Most of the app code. Sections are marked with /* ---- name ---- */
js/theme.js                 Sets white or black before the page is drawn
css/app.css                 The design: colours for both themes are at the top
js/features.js              Jobs, crop library, timeline, calculator
js/native.js                Everything that differs inside the Android and iPhone apps
mobile/                     Android Studio and Xcode projects (docs/MOBILE_APPS.md)
config.js                   YOUR settings: Supabase URL and key, push key, public URL
sw.js                       Service worker (push, offline loading)
manifest.json                Makes it installable on a phone and ready for PWABuilder
404.html, offline.html       Friendly redirect for broken links (such as old email links) and an offline page
privacy.html, terms.html     Draft policies (a lawyer must review them)
lib/                        Supabase, QR and ZIP libraries, hosted with the site so nothing depends on a CDN
screenshots/                Store screenshots listed in manifest.json
icon-192.png, icon-512.png  App icons (placeholders: replace with the real logo)
img/                        Real farm photos (yours): backgrounds, plot cards, and the sky and soil of the growth view
supabase/sql/               Database. Run 01 to 04 in order on a new project
supabase/functions/         Edge Functions: assistant, admin-reset, notify
tools/vapid_keys.html       Makes the push notification keys (open it in a browser)
docs/                       SETUP, ARCHITECTURE, PLACEHOLDERS, TASKS
```

## Quick start (about 45 minutes)

1. Create a free Supabase project. Run `supabase/sql/01` to `05` in the SQL Editor, in order, then `06_super_admin.sql`, `07_super_admin_console.sql` and `08_learning.sql` once your first account exists.
2. Put the project URL and anon key in `config.js`.
3. Upload everything in this folder (except `supabase/`, `docs/` and `tools/` if you like) to a GitHub repo and turn on Pages.
4. Open the site, create your account, choose **Start my own space**. You are now an admin.
5. Make yourself platform admin (one SQL line, see `docs/SETUP.md` step 7).
6. Optional but recommended: set up push, the AI assistant and the cron jobs (`docs/SETUP.md` steps 8 to 11).

Full step-by-step: **docs/SETUP.md**. How it fits together and where to change things: **docs/ARCHITECTURE.md**. Every placeholder in one list: **docs/PLACEHOLDERS.md**. Work for the Luyengo collaborator: **docs/TASKS.md**.

## Rules for everyone working on this

- `config.js` may hold the Supabase **anon** key (it is public by design). It must **never** hold the service_role key, the Ollama key or the VAPID private key. Those live only in Supabase Secrets.
- Change the database only by adding a new numbered file in `supabase/sql/` (05, 06, ...). Never edit an old one that has already been run.
- Work on a branch, open a pull request, and have the other person look at it before merging.
- Crop advice must be checked by an extension officer before it goes in. Cite where a number came from in the pull request.

## Status

Prototype. Built and syntax-checked, with the growth animation and sign-in screen checked in a headless browser. The backend pieces (Supabase policies, Edge Functions, push, cron, payments) have **not yet been tested end to end** on a live project. Testing them is the first job in `docs/TASKS.md`.

## v10
Adds extension spaces, per-space FAQ and feature switches, community tab, learning library, support blocking and notes, sign-up consent and captcha, permission prompts, and the plot photo upload fix. Run `supabase/sql/09_spaces_community.sql` and see docs/SETUP.md "v10 additions".

## v12
New design, To do list, crop library, timeline, calculator, QR scanning on every phone, and Android and iOS projects. No database changes.

## v13
Opens from the phone first, downloads only changes, many security fixes. Run `supabase/sql/11_speed_and_security.sql` and redeploy the `notify` and `admin-reset` functions. See docs/SECURITY.md.

Tests: see tests/README.md (browser tests with a fake Supabase, and real PostgreSQL row-level-security tests).
