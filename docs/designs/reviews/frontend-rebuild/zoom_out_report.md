# Zoom Out review: frontend-rebuild.md

Reviewer: Skeptical Architect (Zoom Out Goldfish), plus Inventive Catalyst (Mode: REVIEW).
Document: `docs/designs/frontend-rebuild.md` (draft, 2026-12-02).
Evidence was taken from the code: `frontend/`, `app/build-www.js`, `deploy/nginx-*.conf|inc`, `backend/lib/push.js`,
`backend/lib/tripUpdates.js`, `backend/routes/*.js`, `backend/test/i18n.test.js`, `e2e/`. No secrets, data folders
or database were touched.

## Verdict

The context is clear. The goal (a public site and client area that look made for Four Ferrets and are easier to keep
correct, split from the staff screens) is well stated, and the doc keeps the stack plain, which is right for this
project. The plan does not pass as written. It misses one structural problem: the staff portal and the new site
share one origin, one service worker scope, one CSP header and one set of push links. It also copies three things
that should stay shared: the text file, the format/escape helpers and the booking-fee rules. And it describes a
motion system that mostly exists already in `frontend/js/animations.js` without mentioning that file.

## Context sufficiency

Passes. Sections 1-3 say what, why and for whom. Section 5 is a useful checklist.

## Findings

### 1. Blocker: staff push notifications and staff deep links break at the switch
Scope: §6 (old anchors), §7 (Staff), §11 Stage 4 (Switch).

Every push link is relative to the site root (`url: './#...'`). After the switch, the root is the new client site.
- Staff links are not in the §6 mapping: `./#booking-requests` (`backend/lib/push.js:61`), `#place-requests` and
  `./#my-place-requests` (`backend/routes/placeRequests.js:107`; handled in `frontend/js/app.js:7962-7965`). After
  the switch, staff tapping these notifications land on the public site.
- Client links missing from the §6 list: `#my-trips` (`push.js:99`) and `#chat` (listed, fine). `#my-trips` is
  absent.
- Push subscriptions belong to the service worker that created them. Today every staff browser subscribed through the
  root `sw.js`. After the switch the old frontend at `/staff/` will register `/staff/sw.js` (it calls
  `register('sw.js')` relatively, `app.js:300`), which is a second worker with a different scope and no
  subscription. The root `sw.js`, now the new site's worker, gets the staff pushes, and its `notificationclick` opens
  the client site.

Why it matters: the doc treats the staff move as a folder move plus one Nginx location. It also changes the
notification identity of every staff device. Fix at the design level: decide where staff notifications point.
Either the backend sends staff links as `/staff/#...` (one small backend change, which §2 allows only if a section
says so), or the new router forwards staff anchors to `/staff/`. Also decide which worker owns staff push
subscriptions, and plan re-subscription or keep a single root worker that handles both. Write the complete list of
anchors out of `push.js`, `tripUpdates.js`, `auth.js:261` and `offers.js` (Admin offers may link to `#schedule`
and other sections) instead of listing them from memory.

### 2. Blocker: the phone app's staff path is not designed
Scope: §7 (Phone app, Staff), §3 (staff "logs in on the same login page").

`app/build-www.js` copies one folder and injects `window.FF_APP_SERVER` into the root `index.html` only (it
throws if the root page changes shape). In the app:
- During the preview, the staff redirect goes to `http://localhost:3000/#portal`, which does not exist on a phone.
- After the switch, `frontend/staff/` is copied into `www/staff/` without `FF_APP_SERVER`. The old `app.js` then
  falls back to `https://fourferrets.net` (`app.js:75`), so a test build pointed at an office server sends staff
  calls to the live server. The cookie note in §7 ("cookie path `/api` is unchanged") does not apply to the app,
  which uses a Bearer token in storage. Whether the token carries from `index.html` to `staff/index.html` depends on
  where it is stored, and the doc does not say.

The doc must say whether staff use the phone app at all. If they don't, the new app should show "use the website"
for staff logins and leave out `staff/` from `www`. If they do, `build-www.js` must inject the server into both
pages and the session hand-off must be specified.

### 3. Major: one CSP for two frontends makes the "drop 'unsafe-inline'" goal impossible as planned
Scope: §7 (Security headers).

`deploy/nginx-headers.inc` sets one `Content-Security-Policy` for the whole server, and it is included in every
location. The staff portal keeps running from the old code, which has 122 inline handlers in `index.html` and 309
`onclick=`/`oninput=`-style handlers built in `app.js`. A stricter CSP on the root would break staff, so the
policy cannot change while both share it. The doc should say that the stricter CSP goes on `location /` only, and
that `/staff/` keeps the loose one (in a separate include, because of the nginx `add_header` inheritance rule
already noted in that file). Otherwise it should drop the goal from this project. As written, the goal stays
"pending" until staff is rewritten.

### 4. Major: a second copy of `i18n.js` (1,886 lines) will drift
Scope: §7 (Text).

"Copied to `frontend-next/js/i18n.js`", then new keys added, means two text files that diverge from day one. At
the switch the old one moves to `frontend/staff/js/i18n.js` and keeps serving staff, so the split is permanent.
Branch names, FAQ, licence facts and shared labels (`LOCATIONS`, `FAQS`, `ABOUT_LIST`) will need editing in two
places, and the i18n test only checks that each file is complete by itself, not that they agree. Simpler: keep one
shared text file (for example `frontend/shared/i18n.js`) loaded by both pages. It is already a plain global-script
file, so the new ES modules can read `window.STRINGS` or a thin `export` wrapper. Point the test at that one file.

### 5. Major: booking-fee and room rules get a third copy
Scope: §5 item 16, §11 Stage 3 ("all rules from `openClientBooking`").

The client booking window already re-implements server logic: `cbRoomPlan`, `cbNights`, `cbFee`, `cbTotal`
(`app.js:6008-6028`) mirror `bookingCore.js` (`roomsIn`, `nightsForRooms`, `bookOnContract`) and
`bookingPrices.js:feesFor`. Porting "all rules" to the new site gives three implementations (server, old staff
window, new client flow), and the money is shown from the two copies that are not authoritative. Note also that
`app.js:1226` says "Clients see the extras they chose but no fees: Customer Service tells them the amounts". That
conflicts with the doc's "totals" step and with the §8 "totals count to the new value" animation. The owner needs to
decide whether clients see fees at all (put it in §10). If they do, the root fix is one read-only quote endpoint that
reuses `feesFor`/`nightsForRooms`. This is the one API addition worth making, and it keeps the client flow free of
pricing rules.

### 6. Major: the motion plan reinvents `frontend/js/animations.js`
Scope: §4 (journey line), §8 (Motion plan), §7 (`js/motion/`).

The doc never mentions `frontend/js/animations.js` (398 lines). It already has the same durations (`fast 0.16`,
`enter 0.45`), the same `power3.out` easing, a reduced-motion early return, Lenis setup, and (per commit `ba78aad`)
heading word reveals, card staggers, route lines, stat count-ups, photo depth and a progress line. That is most of
the §8 table. Start `js/motion/` by porting that file rather than designing presets from zero, and list only what is
actually new (the journey line through booking steps, contract and trip-now; View Transitions).

### 7. Major: format and escaping helpers are described as new, but they exist
Scope: §7 (`js/core/format`, `html` tagged template).

`app.js` already has `toArabicDigits` (1126), `fmtHijri` with Umm al-Qura (1134), `fmtDate`/`fmtDateH`,
`fmtNum`/`fmtMoney` (1918-1922), `escapeHtml`/`escapeAttr` (7410), and the `ico()` icon set with `FF_ICONS` (70).
They are already in daily use. Extract them, with their behaviour
unchanged, into the shared modules (and let the old staff code keep its copy or load the shared one). Rewriting them
risks small differences in money and Hijri output between the staff and client views of the same contract.

### 8. Major: the performance goal and the motion choices pull against each other, and nothing measures it
Scope: §2 (under 3 s on mid-range Android/4G), §8 (logo video intro, Lenis), §9.

A logo video before the hero, Lenis smooth scrolling (it takes over native scroll, and older users on low-end
Android often find that heavy), GSAP+ScrollTrigger on first load, and Google Fonts for three families (Fraunces,
Cairo, plus the new Latin face) all compete with "usable in under 3 s". The doc should say that the intro never
blocks the hero (it plays over an already-rendered page and can be skipped), that GSAP/Lenis load after first paint,
and whether Lenis is kept at all on touch devices. §10 Q3 is the right question, but the answer should come from a
measured budget, not taste.

### 9. Nit: `#/trips` filters are a new feature
Scope: §6 (`#/trips` "filter by month and city nights").

§2 says new behaviour goes to Open questions. A month/city-nights filter is new and should either move to §10 or
be cut until there are enough departures to need it (YAGNI).

### 10. Nit: §5 item 16 describes the client booking window more richly than the code
Scope: §5 item 16.

The current client window builds the room plan automatically (`cbRoomPlan`: one room per up to 4 people). It does
not let the client choose "rooms per city". If the new flow adds room choice, that is a new feature (see 9). If it
does not, fix the checklist so parity is measured against what exists.

### 11. Nit: altitude drops in §4 and §8
Exact radii (8/14/20), durations (0.16/0.45/0.5) and the stagger cap (8) belong in `tokens.css` and the motion
module, not in an architecture doc that the owner approves. They also already differ from `animations.js` (which
has no 0.5 s "page" duration). Keep the doc at roles and principles.

### 12. Nit: test port and file layout
`e2e/playwright.config.js` serves `../frontend` on port 3100, and the specs use old selectors (`#clientScheduleList
.sched-card`, the `[data-p="name"]` field). "The existing flows pass against the new site" really means rewriting
them. Say so in Stage 4 and decide which folder the config serves during the preview.

## What is right and should stay
- No framework, no bundler, static files behind the existing Nginx: matches the project and keeps deploys simple.
- Preview beside the live site with an owner-approved switch and a folder-swap rollback.
- Split of public/client from staff along the real seam (audience), with the API kept stable.
- Escaping on by default in templates, events bound in modules.

---

## Inventive Catalyst (Mode: REVIEW)

### A. Major: "the API stays unchanged" vs "the client must not carry business rules"
Affected scope: §2 Goals (same backend API), §11 Stage 3.
False compromise: to avoid touching the backend, the doc accepts copying fee, nights and room-plan rules into the new
frontend, which is a third copy of logic that decides money.
Proposed resolution: Extraction. Add one read-only `POST /api/me/reservations/quote` that runs the existing
`feesFor` and `nightsForRooms` on the draft and returns totals and the room plan. The client only shows the result.
Secondary liabilities: one extra request per change in the form (debounce it), and a tiny new endpoint to protect
(same `requireRole('client')`, no writes, rate-limited like the others).

### B. Major: "two frontends" vs "one origin, one worker, one CSP, one set of push links"
Affected scope: §7 Staff, Stage 4 Switch.
False compromise: the doc treats the staff portal as a passive folder that can be moved, and accepts shared origin
state (service worker scope, push subscriptions, CSP, anchors) without designing it.
Proposed resolution: Intermediary. Make the new root router the single entry point. It owns the root service worker
for both audiences and forwards any staff anchor or staff session to `/staff/`, and the backend sends staff push
links with an explicit `/staff/` prefix. Give CSP one include per location.
Secondary liabilities: the root worker must know about staff notification types, and that is a small coupling the
rewrite was meant to remove. Two CSP includes to keep in step.

### C. Nit: "rich motion" vs "fast on a mid-range phone"
Affected scope: §2, §8.
False compromise: the intro video and scroll-jacking are accepted as costs of the brand feel.
Proposed resolution: Preliminary Action plus Dynamics. Render the hero statically first, then load motion after
first paint. Turn Lenis and the intro off on low-end devices (`navigator.hardwareConcurrency`/`deviceMemory`,
`saveData`) as well as under reduced motion.
Secondary liabilities: two visual paths to test, and device detection heuristics can misclassify some phones.
