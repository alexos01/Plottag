# Setup guide

Do these in order. Tick each as you go. Where you see **[placeholder]**, replace it with your own value.

## 1. Supabase project
1. Sign up at supabase.com, **New project**, choose the region closest to your users (check whether a South Africa region is offered), set a database password and save it.
2. Wait about two minutes for it to finish.

## 2. Database
SQL Editor, **New query**, paste a whole file, **Run**. Do them in this order, one at a time:
1. `supabase/sql/01_schema_v2.sql`
2. `supabase/sql/02_upgrade_v3.sql`
3. `supabase/sql/03_upgrade_v4.sql`
4. `supabase/sql/04_upgrade_v5.sql`
5. `supabase/sql/05_upgrade_v6.sql`
6. `supabase/sql/06_super_admin.sql` (step 7 below, after the first account exists)
7. `supabase/sql/07_super_admin_console.sql` (the super admin console and support desk)
8. `supabase/sql/08_learning.sql` (the learning loop)

After `09_spaces_community.sql`, you can run `10_learning_starter.sql` to fill the Learn tab with 17 free farming videos and guides.

Then run `11_speed_and_security.sql`. It is needed for speed with many users and closes security holes.

If you move to another Supabase project, also change the address in the `preconnect` line at the top of `index.html`.

Check: Table Editor shows `profiles`, `organizations`, `plots`, `records`, `tickets`, `notifications`, `plans`, `invoices` and more. Plans has three rows.
If a file shows a red error, copy the message and fix it before continuing. Do not skip files.

## 3. Sign-in settings (and the email confirmation link)
Authentication, **URL Configuration**:
- **Site URL**: `https://[yourname].github.io/[repo]/` (with the repo name and the final slash).
- **Redirect URLs**: add `https://[yourname].github.io/[repo]/**` (and the same without `**`).
When someone taps the confirmation link they now land on the app, which shows “Email confirmed. Please sign in.” and the sign-in form. If an old link still ends on a GitHub 404, `404.html` forwards it to the app. If the link goes to `https://[yourname].github.io/` (no repo name), also create a repo called `[yourname].github.io` and put `tools/root-redirect/index.html` in it as both `index.html` and `404.html`.
Authentication, **URL Configuration**: set **Site URL** to your GitHub Pages address, e.g. `https://[yourname].github.io/[repo]/`. Add the same address under Redirect URLs (needed for password reset links).
While testing you can switch off **Confirm email** (Authentication, Providers, Email). Switch it back on before real farmers join.

## 4. config.js
Open `config.js` and fill in:
- `SUPABASE_URL`: Project Settings, API, **Project URL**. Nothing after `.supabase.co`.
- `SUPABASE_ANON_KEY`: Project Settings, API, the `anon` `public` key.
Leave `VAPID_PUBLIC_KEY` for step 8. Leave `PUBLIC_URL` empty unless QR codes will be made from a test copy.

## 5. GitHub Pages
1. Create a repo (public), upload `index.html`, `config.js`, `sw.js`, `manifest.json`, `404.html`, `offline.html`, `privacy.html`, `terms.html`, `apple-touch-icon.png`, the other icons, `lib/`, `img/` and `screenshots/`, `icon-192.png`, `icon-512.png` to the **root**.
2. Settings, Pages, Source: **Deploy from a branch**, branch `main`, folder `/ (root)`.
3. Wait a minute. Open the address. Hard refresh (Ctrl+Shift+R) after every update.

## 6. First account
Open the site, **Create account**, then **Start my own space**. You are the admin of that space.

## 7. Become super admin (the app owner)
SQL Editor: run `supabase/sql/06_super_admin.sql`. It already contains `sokalezwe72@gmail.com`; change the email in it if the owner uses another login. The account must already exist (sign up first).
Sign out and in. A **Platform admin** item appears in the menu.

## 8. Push notification keys
1. Double-click `tools/vapid_keys.html`, click **Generate keys**.
2. Put the **public** key in `config.js` as `VAPID_PUBLIC_KEY`.
3. Keep the **private** key for step 10. Never put it in config.js or GitHub.

## 9. Edge Functions
Supabase, Edge Functions, **Create a new function** (use the dashboard editor), one per folder in `supabase/functions/`. Names must match exactly:
- `assistant` (Verify JWT **on**)
- `admin-reset` (Verify JWT **on**)
- `notify` (Verify JWT **off**)
Paste each `index.ts` and deploy.

## 10. Secrets
Edge Functions, **Secrets**, add:
| Name | Value |
|---|---|
| `OLLAMA_API_KEY` | **[from ollama.com/settings/keys]** (needed only for the AI tier) |
| `OLLAMA_MODEL` | optional. Default `gemma4:31b`. If that name is not available the function picks a model that is |
| `OLLAMA_URL` | optional. Default `https://ollama.com`. Set it to your own Ollama server’s https address to self-host (then no key is needed) |
| `CRON_SECRET` | **[any long random text]** |
| `VAPID_PUBLIC_KEY` | the public key from step 8 |
| `VAPID_PRIVATE_KEY` | the private key from step 8 |
| `VAPID_SUBJECT` | `mailto:[your email]` |

## 11. Cron jobs
Integrations, **Cron**. Create two jobs that send an HTTP request to your function URL with the header `x-cron-secret: [your CRON_SECRET]`:
- Every minute: `https://[project-ref].supabase.co/functions/v1/notify` (sends waiting alerts to phones)
- Daily at `0 4 * * *` (06:00 in Eswatini): `https://[project-ref].supabase.co/functions/v1/notify?mode=remind` (watering, frost, heat, rain, due jobs, germination, harvest)

## 11b. Optional: Google sign-in
Supabase, Authentication, Providers, **Google**: create OAuth credentials in Google Cloud Console and paste the client ID and secret. Add your site address to the Redirect URLs. Then set `GOOGLE_LOGIN: true` in `config.js`. Leave it `false` until this works.

## 12. App settings (in the app)
Menu, Platform admin, **App settings**:
- Charge for plans: leave **Off** while you develop. Everything stays free.
- AI answers per user per day: `3` (set `0` or switch AI off to pay nothing).
- Payment instructions: **[your MoMo number and how to pay]**.
Platform admin also lets you edit plans and add **help lines** (extension numbers every user sees).

## 13. Test it (do this before showing anyone)
- [ ] Sign up as a second user in a private window, join with the invite code from Team.
- [ ] As that farmer: add a plot with a photo, log a planting dated 10 days ago, log a germination check of 80%. The growth view should show a seedling.
- [ ] Turn on phone notifications in Alerts. Post a notice as admin. A push should arrive within about a minute.
- [ ] Open the plot QR on one phone, scan it with a different phone's normal camera. The visitor page should load.
- [ ] Switch the phone to airplane mode, log a record, switch back. It should sync.
- [ ] Ask the assistant a question. Then use Talk to a person and reply from the Support inbox.
- [ ] Platform admin: reset the farmer's password and sign in with it.
- [ ] Register a second account as a **buyer** (market). As platform admin approve it under Market. As farm admin list some produce, then as the buyer send a request, and accept it as admin. Alerts should arrive both ways.
- [ ] Settings: change the colour theme and dark mode, upload a profile photo, save your phone number.

## Troubleshooting
| Message | Cause |
|---|---|
| Invalid path specified in request URL | `SUPABASE_URL` has extra text after `.supabase.co` |
| permission denied for table X | The grant lines at the end of a SQL file did not run. Run `grant select, insert, update, delete on all tables in schema public to authenticated;` |
| Profile not found | `01_schema_v2.sql` did not finish before you signed up. Run `insert into public.profiles (id, full_name, email) select id, email, email from auth.users on conflict do nothing;` |
| Push does nothing | Missing `VAPID_PUBLIC_KEY` in config.js, `notify` JWT still on, or cron header wrong. On iPhone the site must be added to the Home Screen first |
| Assistant says it is not set up | `OLLAMA_API_KEY` secret missing or the function is not named `assistant` |
| Email confirmation link shows a GitHub 404 | Supabase Site URL or Redirect URLs are wrong. See step 3 |

---
## v10 additions (spaces, community, captcha, consent)

1. **Run `supabase/sql/09_spaces_community.sql`** in the Supabase SQL editor (after 01-08). It adds: plot photo upload fix (storage policies, `plot-photos` and `media` buckets, `set_plot_photo`), terms consent, extension spaces, per-space features and FAQ, blocks, internal notes, community posts/comments/likes, learning library.
2. **Captcha**: create a free Cloudflare Turnstile (or hCaptcha) site. Put the *site key* and provider in `config.js` (`CAPTCHA_PROVIDER`, `CAPTCHA_SITE_KEY`). Put the *secret key* in Supabase > Authentication > Attack Protection > Enable captcha. Both must be set, otherwise sign-ups are rejected.
3. **Retention**: schedule `select purge_old_data();` weekly (Supabase > Database > Cron).
4. **Extension spaces**: sign in as super admin > Spaces > create extension space, then link farm spaces to it. Farm crop questions then route to that extension space.
5. **Features per space**: Settings > Features (admin) hides tools a space does not need (market, QR, growth animation, AI, pest watch).
6. **Privacy/Terms**: `privacy.html` and `terms.html` are written for this app but must be reviewed by a lawyer; set your company name and address. Bump `TERMS_VERSION` in `js/app.js` if you change them, so users are asked to accept again.
7. **Photo upload check**: after SQL 09, open a plot > Photo and upload from gallery. If it fails, the error toast now names the cause (usually a missing bucket or policy).
