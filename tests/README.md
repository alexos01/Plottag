# Tests

Browser tests run the real `index.html` in headless Chromium against a fake Supabase (`fake.js`). No keys or network needed.

    pip install playwright && playwright install chromium
    python3 tests/t2.py     # community, learn, FAQ, plot photo, CSV import, extension and support spaces
    python3 tests/t3.py     # sign-up consent, captcha, terms and permission dialogs, upload failure, super admin
    python3 tests/t6.py     # speed, sync, offline, updates, injected text (parts: xss, sync)
    python3 tests/t5.py     # every tab as every kind of user, Learn tab with the starter material
    python3 tests/t4.py     # themes, jobs, crops, timeline, calculator, QR reading, phone layout, native app bridge

If Playwright has no browser of its own, the tests use the Edge or Chrome on your computer.

Database tests run the real SQL files 01 to 09 on a throwaway PostgreSQL 16 and check row-level security:

    createdb pt && psql pt -f tests/sql/supabase_stub.sql
    for f in supabase/sql/0*.sql; do psql pt -q -f $f; done
    psql pt -f tests/sql/rls_tests.sql      # lines starting "expect ERROR" must show an error

These do not replace a test on your real Supabase project (email delivery, captcha, Edge Functions and Ollama are not covered).

## Attack, normal-use and 1,000-user tests
These build the real database from `supabase/sql` on your own computer. They never touch the live one. Needs Node 24, about 1 GB of free disk space, and a folder outside OneDrive.

    cd tests/db && npm install
    npm run attack    # tries to break the rules as different users. Must say HOLES 0
    npm run works     # normal use by every role. Must say BROKEN 0
    npm run load      # 1,000 people open the app within 20 seconds

Run the first two after every new SQL file.
