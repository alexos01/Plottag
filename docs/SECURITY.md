# Security and scale

Tested in December 2026 on a local copy of the database, never on the live one.

## How the app is protected
- **Row security** in Postgres decides who sees and changes what. The app itself is never trusted.
- Someone without an account can call one function only: `public_plot`, the page behind a plot's QR code.
- Text typed by users is escaped on every screen, and a Content-Security-Policy stops injected scripts from running.
- Signing out removes farm data from the phone. Unsent records stay until that person signs in again.

## Rules for new SQL
1. Turn on row security for each new table and write its rules.
2. In rules, write `(select public.my_org())`, not `public.my_org()`. Without the `select` it runs once per row.
3. Functions with `security definer` must check who is calling. Use `is distinct from`, not `<>`: with no role, `<>` lets people through.
4. Add an index for every column used to filter or sort.
5. Run `npm run attack` and `npm run works` in `tests/db`.

## Settings only the owner can change (Supabase dashboard)
- **Authentication, Attack Protection:** turn on CAPTCHA with the Turnstile secret key. Until that is on, the box on the sign-in page can be skipped by attackers. Turn on leaked-password protection if your plan has it.
- **Authentication, Passwords:** at least 8 characters. **Rate limits:** keep the defaults.
- **Two-step sign-in** on your own Supabase, GitHub and Cloudflare accounts. They control everything else.
- **Backups:** the free plan has none you can restore. Export the database regularly or upgrade before real farms depend on it.

## Known limits
- Photos are in public storage: anyone who has a photo's exact link can open it.
- Farm admins can set a new password for members of their own space. This is by design, for farmers without email.
- GitHub Pages cannot send every security header, so another site could show PlotTag inside a frame.
- A visitor with a plot's QR link sees the farmer's name and an approximate location (about 100 m).
