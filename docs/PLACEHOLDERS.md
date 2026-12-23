# Placeholders: what to replace and where

| Placeholder | Where | What to put |
|---|---|---|
| `PASTE_PROJECT_URL` | `config.js` | Supabase Project URL |
| `PASTE_ANON_PUBLIC_KEY` | `config.js` | Supabase anon public key |
| `PASTE_VAPID_PUBLIC_KEY` | `config.js` | Public key from `tools/vapid_keys.html` |
| `GOOGLE_LOGIN` | `config.js` | `false` until Google sign-in is set up in Supabase |
| `PUBLIC_URL` | `config.js` | Optional: your live address, so QR codes always point there |
| Super admin email | `supabase/sql/06_super_admin.sql` | `sokalezwe72@gmail.com` is already in it. Change it if needed |
| `OLLAMA_API_KEY`, `CRON_SECRET`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` | Supabase Secrets | Your own values. Never in GitHub |
| Payment instructions | In the app: Platform admin, App settings | Your MoMo number or bank details and how to pay |
| Plan names, prices, limits | In the app: Platform admin, Plans | Current prices are examples (SZL 99 and 299) |
| Currency | In the app: App settings | `SZL` by default |
| Extension officer numbers | In the app: Platform admin, Help lines (for everyone) or Extension help (per space) | Real numbers, verified by phone |
| Logo and icons | `icon-*.png`, `apple-touch-icon.png`, `manifest.json`, `screenshots/` | Real logo (192, 512, maskable and 1024 px) and fresh screenshots from the live app |
| Contact for enquiries | `config.js`: `CONTACT_NAME`, `CONTACT_EMAIL`, `CONTACT_LINKEDIN` | Your public email and your LinkedIn address. The LinkedIn link stays hidden until you replace `YOUR-NAME` |
| Privacy notice and terms | `privacy.html`, `terms.html` | Drafts. Have a lawyer review them before launch |
| Name, colours | `index.html` CSS, top of the style block (`--leaf`, `--sun`, `--hero`) and the `theme v5` block | Brand colours |
| Welcome text | `index.html`, search `Know your land` and `Grow with confidence` | Final wording |
| Sample location on the welcome page | `index.html`, `LAT0` and `LON0` | Any coordinates you like (the sample only) |
| Crop guidance | `index.html`, `const KB` | Checked, local values |
| Germination days, crop shapes, colours | `index.html`, `GERM`, `KIND`, `LEAF` and the same `GERM`, `DAYS` in `supabase/functions/notify/index.ts` | Checked local values. Keep both files in step |
| FAQ for the help assistant | `index.html`, `const FAQ` | Real questions farmers ask |
| Footer credits | `index.html`, `<footer>` | Keep the imagery and weather credits |
| Privacy policy and terms | Not in the app yet | Write them, host a page, link it in the footer and on sign-up (see TASKS 5.3) |
| Photos | `img/` folder. Used for the sign-in, splash, home and listing pictures (`PHOTOS` list in index.html and the CSS for the splash and sign-in) | Your own photos. Get permission from every person who can be recognised in them |
| Screenshots | README (add a `docs/img/` folder) | After testing |

- `CAPTCHA_PROVIDER`, `CAPTCHA_SITE_KEY` in config.js (secret key goes in Supabase, not the repo).
- Company name/address in privacy.html and terms.html.
