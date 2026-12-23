# Tasks for the Luyengo collaborator

Hello, and thank you for helping. This list is for a final-year student. Most tasks need **no coding**. Tasks marked **[code]** are optional extras if you enjoy it. Ask questions early. Write what you find, so the next person can use it.

**How we work:** one GitHub Issue per task, one branch per piece of work, a pull request for anyone to review. Never put passwords or keys in GitHub (see README rules). Keep a short weekly note: what you did, what is stuck, what you need.

## Phase 0: get running (week 1)
- **0.1 Get access.** Accept the GitHub invite. Create your own free Supabase project (a separate one for testing, so you cannot break the main one).
- **0.2 Run the app** by following `docs/SETUP.md` steps 1 to 6 on your test project.
- **0.3 Walk through every screen** as farmer, officer and admin (make three test accounts). Write down anything confusing or broken in a GitHub Issue with a screenshot.
- **Done when:** you can sign in, add a plot, log a planting and a germination check, and see the growth view.

## Phase 1: make the crop advice right (weeks 1 to 3)
The tables in `index.html` (`KB`, `GERM`) are general numbers. Local knowledge matters most here.
- **1.1 Check the nine crops** (tomato, spinach, cabbage, onion, carrot, green pepper, maize, beans, potato) with an extension officer or a lecturer: days to harvest, best temperature, water, soil pH, usual germination days. Put corrections in a table (crop, value, source, who confirmed it).
- **1.2 Add Eswatini crops and varieties** farmers actually grow (for example sweet potato, butternut, jugo beans, local spinach and rape). List what is needed for each: the same fields as 1.1.
- **1.3 List the 10 pests and diseases that hurt vegetables around Luyengo** by season, with the usual local names and what extension officers advise first. We use this for alerts and photos.
- **1.4 Local planting calendar:** best months to sow each crop in the Middleveld. One page per crop is enough.
- **1.5 Safe-harvest periods:** collect the label withholding periods for the sprays and fertilisers sold in local agro-shops. Table: product, active ingredient, days.
- **Done when:** the tables are in a document the lecturer or officer has read and agreed. **[code]** then update `KB`, `GERM`, `KIND` and `notify/index.ts` in a pull request.

## Phase 2: real people (weeks 2 to 5)
- **2.1 Extension contacts.** Phone or visit the Ministry of Agriculture offices and extension officers near Luyengo. Get name, role, area, phone, WhatsApp yes or no, and **permission to publish it**. Never guess a number. Give the list to the app owner to enter in Platform admin, Help lines.
- **2.2 Farmer pilot.** Ask 5 to 10 farmers to try it for two weeks. Help each add a plot and a photo. Record: who, phone type, signal quality, what confused them, what they liked.
- **2.3 Short interviews** (15 minutes each, with 5 farmers and 2 officers): what records do you keep now, what goes wrong, what would make you pay, how much per month feels fair, how would you pay (MoMo, cash, bank)?
- **2.4 Collect real germination data** from the pilot plots: crop, planting date, date seedlings appeared, percentage. We use it to correct `GERM`.
- **Done when:** a pilot report (2 pages) with the findings and the top 5 changes farmers asked for.

## Phase 2b: the market side (weeks 3 to 6)
- **2b.1 Find 5 real buyers** near Luyengo (market vendors, shops, hotels, school kitchens). Ask what they buy each week, how much, what price per kg, and what they need to trust a seller (records, photos, safe-harvest dates). Get permission to contact them.
- **2b.2 Price list:** collect typical local prices per kg for the nine crops (and any you add) from two markets across two weeks. Table: crop, market, date, price.
- **2b.3 Test the buyer flow** with two buyers: register, wait for approval, browse, send a request, get an answer. Note what confuses them.
- **Done when:** a short report plus a table of real buyers (with permission) the app owner can invite.

## Phase 2c: the support desk (weeks 3 to 6)
- **2c.1 Write 15 quick replies** in plain English for the questions farmers ask most (sign-in problems, adding a plot, germination checks, safe-harvest days, payments). The super admin pastes them in Super admin, Support team, Quick replies.
- **2c.2 Be a support agent for the pilot.** Ask the app owner to add you in Super admin, Support team. Answer pilot farmers' requests from the Support desk and note how long each takes and what you could not answer.
- **Done when:** a list of the 10 most common questions with the answers that worked.

## Phase 2d: teaching the app (ongoing)
- **2d.1 Review the unanswered questions** every week in Super admin, Learning. Write clear answers (no pesticide doses) and ask an extension officer to check each one before you save it.
- **2d.2 Check the learned numbers.** Once crops show local harvest windows, compare them with what the extension officers expect. Report any that look wrong (often a mistyped date).
- **2d.3 Pest watch:** when a pest warning appears, confirm with the farmers and write down what extension officers advise first. Add it as an FAQ answer.

## Phase 3: language and clarity (weeks 3 to 6)
- **3.1 siSwati translation.** Export every visible sentence into a spreadsheet (English, siSwati). Start with sign-in, plots, journal, alerts and help. Have a second speaker check it.
- **3.2 Plain-language review.** Read each screen aloud as a farmer would. Mark words that are too technical. Suggest simpler ones.
- **3.3 Icons and pictures:** list where pictures would help non-readers (for example crop symbols, a watering can for irrigation).
- **3.4 [code]** Move the text into a `strings.js` per language with a `t("key")` helper, then add a language switch. Do this only after 3.1 is finished.

## Phase 4: testing (weeks 3 to 8)
- **4.1 Phone test:** try the site on a cheap Android phone with a slow connection, and on an iPhone if you can. Note anything slow, cut off or hard to tap.
- **4.2 Offline test:** airplane mode, log three records, reconnect, check they all sync once and none are lost.
- **4.3 QR durability:** print tags on paper, laminated paper, and any local stake material. Leave them in sun and rain for two weeks. Scan with 3 different phones in morning, noon and evening. Record how many scans work and when they fail. Suggest the size and material to use.
- **4.4 Security check:** try to see another space's data using two accounts (it must fail). Try to edit a plot as a farmer (it must fail). Write down anything that works that should not. **[code]** Write SQL checks for it.
- **4.5 Alerts test:** check watering, frost, rain and germination alerts arrive at sensible times and are not annoying. Suggest changes to the wording and the number per week.
- **Done when:** a test report with a list of bugs, each as a GitHub Issue with steps to repeat it.

## Phase 5: money and rules (weeks 4 to 8)
- **5.1 Payment options:** find out how a small app can collect money in Eswatini: MTN MoMo developer access and "go live" steps, Eswatini Mobile, bank options, fees, who needs to register, and what documents are needed. A table with pros, cons and costs. Do not sign anything.
- **5.2 Pricing:** from the interviews (2.3), suggest 3 plans: what farmers get, what an extension office or co-op gets, and a price for each.
- **5.3 Privacy and terms:** research what Eswatini law says about storing people's personal data and photos, and what a farmer must agree to. Draft a one-page plain-language privacy notice and terms. A lawyer must check it before use.
- **5.4 Support plan:** who answers the **Talk to a person** requests, in what hours, and what to say when you do not know. Draft 10 ready answers.
- **Done when:** a short report for each, with sources.

## Phase 6: documentation (ongoing)
- **6.0 Photo permission.** The app uses real farm photos that show people. Ask each person shown for written permission to use their picture in the app. Keep the forms. Replace any photo without permission.
- **6.1 Farmer guide** (4 pages, plenty of pictures): sign up, add a plot, scan the tag, log work, read alerts, get help. Take screenshots from the real app. English first, siSwati after 3.1.
- **6.2 Extension officer guide** (2 pages): Team, assigning plots, answering requests, notices.
- **6.3 Training plan:** a 1-hour session for 10 farmers: agenda, what to bring, a practice checklist.
- **6.4 Keep these docs correct:** whenever the app changes, update `docs/`.

## Optional coding tasks (only if you want)
- Write tests for `advise()` and `growState()` using sample plots.
- Check colours and text sizes for readability in sunlight and for colour-blind users.
- Add a "download my data" button and a "delete my account" request.
- Replace the plain prompt box for temporary passwords with a proper dialog.
- Add a PDF version of the dashboard report.

## Who does what
| Collaborator | App owner |
|---|---|
| Field work, interviews, local content, testing, translation, guides | Backend setup, secrets, payments, publishing, final decisions |
| Check advice with officers and lecturers | Enter verified phone numbers and plan prices |
| Report bugs and ideas as Issues | Fix or schedule them |

## v10 tasks for the collaborator
- Write 20+ Q&As per space type (farm, extension) in Space FAQ, in English and siSwati.
- Add 5-10 learning videos (YouTube links) to the Learn tab as an extension officer.
- Have privacy.html / terms.html reviewed by a lawyer or the university legal office.
- Test photo upload, captcha sign-up, blocking a user and community posting on a real phone.
