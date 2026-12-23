# Architecture and where things live

## Big picture
```
Phone or laptop browser (index.html, config.js, sw.js)
   |  sign-in, data, photos            |  push messages
   v                                   ^
Supabase: Auth, Postgres (with row-level security), Storage (plot-photos), Edge Functions
   |- assistant     AI answers from Ollama (daily limit), using your team’s FAQ answers as context
   |- admin-reset   admin sets someone's temporary password
   |- notify        makes reminders and sends push (called by cron)
Outside services (no keys needed): Open-Meteo weather, Wikipedia photos, BigDataCloud place names
```
There is no server of our own. All rules about who can see or change data are enforced **in the database** (row-level security), so a clever user cannot get around them from the browser.

## Roles
| Role | Can |
|---|---|
| Market buyer | Registers as a buyer. After the platform admin approves them: sees available produce and its records, sends requests, posts open demands. Cannot see any farm's plots or people |
| Visitor (not signed in) | Open a plot's QR link and read a limited, read-only summary |
| Farmer | See and log work on **own** plots, add plots, use help and alerts |
| Extension officer | See all plots and records in the space, add records, answer farmer requests, post advisories (notices), see the Team list |
| Farm admin (the farm owner) | Everything in the space, including the market side: list produce, see buyer requests and the demand-versus-supply table, accept or decline, call or WhatsApp buyers. Also: edit or delete plots, assign owners, change roles, remove people, reset passwords, notices, extension contacts, billing, delete records |
| Support agent | Added by the super admin. Reads and answers PlotTag support requests (the Support desk). Cannot see billing, settings or manage users |
| Super admin (platform admin, app owner) | Everything across all spaces: users, spaces, billing and settings, help lines, notices, support, passwords |

A person belongs to one **space** (organisation). Spaces cannot see each other. The first person to create a space is its admin. Platform admins are created only by SQL (`platform_admins` table).

## Database (supabase/sql)
| Table | Purpose |
|---|---|
| `organizations` | Spaces. Plan, billing status, invite code |
| `profiles` | One per login: name, phone, role, space |
| `plots` | Plot facts, location, soil, photo, owner |
| `records` | The journal: type (planting, germination, input, irrigation, pest, soil_test, harvest, note), status (done or planned), date, amount, safe days |
| `extension_contacts`, `global_contacts` | Phone numbers per space, and for everyone |
| `notices` | News from space admins or the platform |
| `tickets`, `ticket_messages` | Support requests that reach a person |
| `notifications`, `push_subscriptions` | Alerts feed and phone push addresses |
| `app_settings`, `plans`, `invoices`, `ai_usage`, `platform_admins` | Billing, AI limit, owner list |
| `listings`, `market_orders` | Produce for sale, and buyer requests (`org_id` empty = open demand any farm admin can pick up) |
Key functions: `create_org`, `join_org`, `remove_member`, `public_plot` (visitor view), `create_invoice`, `submit_payment`, `platform_*` (owner tools), `ai_take` (daily AI limit).

## Flows
- **Offline sync:** records get an id on the phone and are saved in `localStorage` with `sync:false`. `push()` upserts them when online (every 20 seconds, on reconnect, or Sync now). Plot edits and photos need a connection.
- **QR:** each plot's QR holds `https://site/?p=<plot id>`. Opening it signed out shows the visitor page (`public_plot`). Signed in, your own plots open directly. The code is `qrDraw`, `qrAll`, `qrSheet`.
- **Growth view:** `growState(plot)` reads the latest planting and germination records and the crop tables, `growScene` draws it on a canvas. The slider uses `modeForDay`.
- **Alerts:** triggers in SQL write rows to `notifications` for events (notice, ticket, role change, new member, payment, harvest too soon). `notify?mode=remind` (daily) adds weather, watering, due-job, germination and harvest-window alerts. `notify` (every minute) sends unsent rows as push.
- **Help:** FAQ (free) then AI (`ai_take` limits it) then a ticket. Crop tickets from farmers go to the space's staff, others go to platform support. Staff can take, resolve or escalate.
- **Market:** a farm admin publishes a `listing` (optionally linked to a plot so buyers can see its records through `public_plot`). A verified buyer sends a `market_orders` row. The admin answers with `respond_order` (accept, decline, delivered) and the buyer is notified. Open demands are visible to all farm admins until one accepts it.
- **Billing:** `billing_enabled` is **false**, so no limits apply. When true: plot and member limits come from the plan (`org_plan`), the admin creates an invoice, pays outside the app, types the transaction ID, and the platform admin confirms it, which activates the plan for 30 days.

## Map of index.html (search for these comments)
| Section | What is there |
|---|---|
| `crop knowledge` | `KB` per crop: days to harvest, temperature, water, soil pH, pests, diseases, tip |
| `live weather and real photos` | `wxFor` (Open-Meteo), `wiki` (Wikipedia photos) |
| `3D viewer` | `makeViewer`: the sample plot on the welcome page only |
| `screens`, `auth` | `gate`, `view`, sign-in and sign-up, spaces |
| `sync` | `pull`, `push`, offline handling |
| `plots` | Plot list, plot form, photo upload, `savePlot` |
| `advice from soil...` | `advise` rules, `violations` (safe harvest) |
| `growth scene` | `GERM`, `KIND`, `LEAF`, `growScene`, `growState`, `growUI` |
| `dashboard`, `extension help`, `team` | Those pages |
| `v3 additions` | Drawer, weather card, visitor mode, QR, notices, platform admin, help |
| `v4 additions` | Passwords, QR download all, alerts and push, billing, platform settings |
| `theme v5` and `v6` (in the CSS) | Colours, glass look, splash, login, home, bottom bar, themes |
| `v6 additions` | Theme settings, splash, welcome animation, home, settings, market (buyer, farm admin and super admin views) |

## How to add or change things
- **New crop:** add it to `KB`, `GERM`, `KIND`, `LEAF` and the crop lists (search `CROPS`), and to `DAYS`, `GERM`, `TENDER` in `supabase/functions/notify/index.ts`. Add a Wikipedia title (`wk`) if the name differs.
- **New record type:** add it to `TL` in index.html and to the check constraint in a new SQL file (like `04_upgrade_v5.sql`).
- **New language:** not built yet. Plan: move visible text into a `strings.js` per language and a `t("key")` helper. See TASKS 3.
- **New alert:** add a trigger in a new SQL file (event) or a rule in `remind()` in the notify function (schedule).
- **Payments later:** keep `invoices` as the record. Add an Edge Function that receives the provider's confirmation and calls the same logic as `platform_confirm_invoice`.

## Security notes
- The browser only ever holds the Supabase anon key. Row-level security protects data.
- Visitor view exposes only: name, crop, size, soil, drainage, water, goal, photo, space name, first name, last 15 done records, and location rounded to about 100 m.
- Passwords are never stored by us. Admin-set temporary passwords go through the `admin-reset` function, which checks the caller is the person's space admin or a platform admin.
- Text from users is escaped before it is shown (`esc`). Keep doing that for anything new.
- Limits: this is a prototype. Before real farmers use it, get the policies reviewed (see TASKS 4.4) and add a privacy policy.

## The learning loop (what “the app learns” really means)
This is not a neural network trained on farmers’ data. It is four practical feedback loops that make the app better the more it is used:
1. **Questions it could not answer.** Help searches and whether the answer helped are recorded (`help_events`). The super admin sees the unanswered questions (Super admin, Learning) and writes an answer once. It is saved in `kb_articles`, shown to everyone in search, and also passed to the AI assistant as context. Support agents can also tap “Save answer as FAQ” inside a support case. Each answer’s helpful and not-helpful votes change how high it ranks.
2. **Real records replace general tables.** `crop_learning()` computes days to first harvest, germination and yield per m² from finished plots (at least 3, and the app only shows them when 5 or more agree). `hvR()` in index.html uses them for harvest windows and yield estimates.
3. **Safe-harvest days.** `product_learning()` returns the cautious 75th percentile of the days farmers recorded for each product, and the form suggests it (with a reminder to read the label).
4. **Early warning and fixing.** `pest_watch()` shows pests reported in your space and, when 3 or more farms agree, across other farms. Browser errors go to `app_errors` (shown to the super admin with counts) so the most common ones get fixed first.
Only counts and medians with at least 3 records are shared between spaces. The AI model itself is not fine-tuned; improving the model would need a separate, consented dataset.

## v10/v11 architecture notes

**Space kinds.** `organizations.kind` is `farm` or `extension`. A farm space can point at one extension space (`ext_org_id`). Extension spaces have no plots or market; they get Questions, Learn, Community and Space FAQ. `roleKey()` returns `ext` for members of an extension space.

**Support workers' space.** People in `support_agents` (no organisation) get their own navigation: Home, Desk (ticket list), Space (workload, requesters with block/unblock, blocked list, personal quick replies, shared FAQ) and Notices. Super admin sees the same Space tab. Ticket routes are `org`, `ext` and `platform`; only `platform` tickets reach support agents. Internal notes are `ticket_messages` with `sender_role = 'note'`.

**Blocks.** `blocks(user_id, scope, reason)` with scopes `support`, `extension`, `community`. Enforced by RLS (`is_blocked`) so a blocked person's insert is rejected by the database, not just hidden in the UI. Managed through `set_block` and `blocked_list`.

**Features per space.** `organizations.features` (jsonb) switches tools off. `featView(view)` gates navigation and `applyFeatures()` adds body classes (`nf-qr`, `nf-growth`, `nf-ai`) that hide the matching buttons.

**FAQ and learning loop.** `kb_articles.org_id` null = shared by everyone; otherwise it belongs to a space (and is readable by an extension space linked to it). On the device `kbSearch` ranks questions with TF-IDF and helpful/not-helpful votes. Unanswered questions go to the support team, whose answers become new FAQ entries.

**Community.** `posts`, `comments`, `post_likes`, with per-user rate limits and notifications in SQL. Staff of the space (or of the linked extension space) can pin, hide, delete and block posters.

**Library.** `library_items` hold YouTube/Vimeo links, uploaded videos/pictures/PDFs (`media` bucket, 50 MB) and articles. Public items are visible to everyone; others to the publisher's linked spaces.

**Consent and captcha.** Sign-up stores `terms_version` and `terms_accepted_at` in user metadata; after login `tosCheck()` asks anyone on an older version to accept again (`accept_terms` RPC). Captcha (Turnstile or hCaptcha) is verified by Supabase Auth, so it cannot be bypassed from the browser.

**CSV import.** `importCsv()` reads the same columns the CSV export writes. It is reachable from the installed app's file handler (`launchQueue`), `?v=import`, and skips duplicates and plot codes that do not exist.
