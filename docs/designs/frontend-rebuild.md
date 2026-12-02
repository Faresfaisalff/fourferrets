# Frontend rebuild: public site and client area

Status: revision 2 (2026-12-02), after the EGM Goldfish review; Stages 1-4 done; switched 2026-12-02 (site in `frontend/`, staff dashboard in `frontend/staff/`; undo: git tag `before-frontend-switch`) (`docs/designs/reviews/frontend-rebuild/`).
Owner decisions: rebuild the public site and the client area from the beginning; keep the brand (deep red, cream,
logo, Fraunces + Cairo) with a new design; rich but classy animation; build as a preview beside the current site and
switch only after the owner approves.

## 1. Why

The current frontend is one page (`frontend/index.html`, 952 lines), one script (`frontend/js/app.js`, 9,122 lines)
and one stylesheet (`frontend/css/style.css`, 2,782 lines) serving visitors, clients and staff at once. Polish passes
override each other (the 2026-12-02 audit found one rule defined three times), every screen is an `innerHTML` string,
and public/client/staff share markup and state. The owner wants a site that looks and feels made for Four Ferrets,
with motion, and that is easier to keep correct.

## 2. Goals and non-goals

Goals
- A new public site and client area, designed from scratch inside the brand, Arabic (RTL) and English (LTR) equal.
- Every feature visitors and clients have today keeps working with the same rules (section 5).
- Rich, calm motion that explains what changed; `prefers-reduced-motion` turns movement off.
- Measurable speed on a mid-range Android phone (section 9).
- The backend API stays as it is; the few server changes are listed in section 11.

Non-goals
- Redesigning the staff screens. They keep running from the current frontend, which moves to `/staff/`. Only the
  small hand-off changes in section 7.4 touch the old code.
- New business features. Anything new is an owner question (section 12). In particular: no fees, discounts or
  payments are shown to clients (the server hides them on purpose: "Customer Service tells the client the fees"),
  no notification history, no client paper removal, no trip filters.
- A framework or bundler. Plain HTML/CSS/JS served as static files by Nginx (and by `server.js` with
  `SERVE_FRONTEND=1` on Render).

## 3. Users and their jobs

| Who | Device | Jobs |
|---|---|---|
| Visitor (Arabic first, many older pilgrims) | phone | see departures, offers and Hajj; trust the agency (licence, branches); contact by WhatsApp/phone; ask the chatbot; sign up |
| Client | phone (app or browser) | see the contract and installments; link a contract; book a trip for the family with papers; follow bookings; apply for Hajj with papers; follow the trip live; read the guide; chat with customer service; manage account and phone alerts |
| Staff | desktop and the phone app | log in on the same login page, then work in the staff portal at `/staff/` |

## 4. Brand and visual system

Kept: `--maroon #5c1019`, `--red #a31f2e`, `--gold #b8862e` (`--gold-ink #7d5a14` for text), `--ink #181410`,
`--parchment #f3eee1`, `--cream #fffcf5`; logo files; the Makkah hero photo; Fraunces (display); Cairo (Arabic).

New
- Latin text face replaces Inter (proposal: Instrument Sans; owner question 1). Three families at most, subset,
  `font-display: swap`, preconnect, only the weights used (400, 500, 600).
- `css/tokens.css`: colour roles (surface, raised, line, text, muted, accent, danger, success), 4 px spacing scale,
  separate Latin and Arabic type scales and line heights, radii (controls 8, cards 14, sheets 20), two neutral
  shadows, motion durations and easings.
- Cascade order and nothing else: `tokens.css` → `base.css` (reset, type, RTL with logical properties only) →
  `components.css` → `pages/*.css`. No component rule is redefined later; `!important` only on `.hidden`.
- The one memorable element, the journey line: a thin gold route with start and end dots. It draws under the hero
  headline, joins departure and return dates on trip cards, shows the booking steps, the contract (paid → remaining)
  and the stages of "My trip now". Everything else stays quiet.

## 5. Behaviour inventory (must keep, same rules)

### 5.1 Public
1. Header: logo, About, Locations, Schedule, Contact; EN/ع; Log in, Sign up; side menu on phones.
2. Hero: licence line, headline, two actions, Makkah photo.
3. Offers (`GET /api/offers`): hidden when none; single-offer layout; button link is `https://…` (new tab) or a
   page section `#<id>` (any id the Admin types; section 6.2).
4. Hajj seasons (`GET /api/hajj/public`): hidden when none; packages, lottery open/closed, register.
5. About: stamp and facts (2011, 5 branches, Category A, 4.5 on Google).
6. Branches (5) with map links; 7. Upcoming departures (`GET /api/schedule`): dates, route line, seats left,
   "Book" for clients; 8. FAQ (4); 9. Contact (phone, WhatsApp, email, head office, Facebook, TikTok; form →
   `POST /api/messages`); 10. Footer.
11. WhatsApp button (hidden for staff); "Ask us" chatbot (`/api/assistant`, only when on, visitors only); cookie
   notice (`ff_cookie_ok`); privacy window; install banner (`ff_install_dismissed`); `sw.js` + manifest.

### 5.2 Accounts
12. Log in, sign up (client only), forgot password, reset (`#reset=<64 hex>` email link), first login with a
    temporary username (`POST /api/me/first-login`, 403 `mustChangeLogin` anywhere sends the person there), staff
    off-hours message (`offHours`, `workHours`), staff hand-off (7.4).

### 5.3 Client area
13. Countdown to the next trip (from `/api/me/trips`).
14. Contract (`GET /api/me/contract`, the most recent contract, client view): status, paid %, balance, next due,
    overdue count, installment schedule; with no contract, the link form (`POST /api/me/link-contract`: contract
    number, owner's name with at least two names, `01` + 9 digit mobile; 5 tries per hour).
15. My trips (`/api/me/trips`).
16. My bookings (`/api/me/reservations`): trip, status (pending/confirmed/rejected), travellers, room; papers per
    traveller via `/api/booking-docs/:id`: photo + passport, view and upload/replace until departure (no remove).
17. Booking (today's client window, rules exactly as `openClientBooking`/`cb*` in `frontend/js/app.js` 5980-6125):
    - contracts from `/api/me/contracts`; usable when `!blocked && status !== 'cancelled'`; none → link form;
    - first traveller's name pre-filled with `clientName`; at most `maxTravelers || pax` travellers; names required;
    - age group per traveller from `GET /api/lists` (age options); extras from `/api/reservations/extra-prices`
      without prices: gift contracts only `visa`, `visaOnly`, `ticket`; extras with `unit === 'night'` and `auto`
      extras hidden;
    - room plan worked out automatically (one room per up to 4 people, infants not counted, groups of 4 above 6);
      no rooms step, no hotels, no extra nights, no totals;
    - men/women choice only when `pax === 1 && !gift && travellers === 1`, default `roomGender`;
    - nights needed shown; send disabled when the contract has too few nights left;
    - request body exactly `{contractNo, scheduleId, notes, roomPlan, gender, travelers:[{name, age, extras}]}`;
    - after the booking is created, papers upload one by one (jpeg/png/webp/pdf, 6 MB), with a list of failures.
18. Departures inside the account with Book buttons.
19. Hajj (`/api/hajj/public`, `/api/hajj/mine`, `POST /api/hajj/apply`, `PATCH /api/hajj/mine/:id/cancel`, papers):
    up to 10 people; at least three names each; national ID 14 digits (birth date and gender read from it) or
    passport with birth date and gender; first person's mobile `01` + 9 digits; relation list; terms ticked when the
    season has terms; package filtered by `forLottery`/`forDirect`; lottery only while open; errors
    `{error, index, field}` shown on that person and field; papers per person `idFront`, `idBack`, `photo` (ID) or
    `passport`, `photo`, 6 MB, uploaded one by one after creation; cancel only when `registered`/`booked` and nothing
    paid; a paper opens in a new window from a blob.
20. My trip now (`/api/me/trip-now`): status, updates, tour guides with call/WhatsApp; refresh every 60 s.
21. Guide (`/api/guide`): cities, categories, map/call, photos; editing stays staff-only (staff use `/staff/`).
22. Phone alerts box (`/api/push/*`): states `needHttps`, `iosInstall`, `unsupported`, `blocked`, `on`, `off`;
    enable, test, disable; off inside the native app.
23. Customer service chat (`/api/me/chat`, every 6 s while open).
24. Settings: profile (`/api/me/profile`), photo (`/api/photos/:username`), password (`PUT /api/me/password` returns
    a new `token`), delete account (`DELETE /api/me` with password).

### 5.4 Phone app (Capacitor)
25. Server address `FF_APP_SERVER`; Bearer `ff_token` (cookies don't work there); always opens on Home; bottom tab
    bar; StatusBar style/colour; SplashScreen hide; offline bar; intro video only in the app or the installed PWA;
    Android back button chain: open dialog → open sheet → chat → account page → home → scroll to top → exit; sheets
    slide up; safe areas.

### 5.5 Kept storage keys
`ff_lang` ('ar'|'en'), `ff_cookie_ok`, `ff_install_dismissed`, `ff_user` (exactly the `publicUser()` shape),
`ff_token` (native only), sessionStorage `ff_view`. The staff site's `ff_seen_*` keys are untouched.

## 6. Pages and navigation

### 6.1 Routes (one static `index.html`, hash routes; work in the app and need no server rules)

| Route | Page |
|---|---|
| `#/` | Home (sections keep their old ids: `offers`, `hajj`, `about`, `locations`, `schedule`, `faq`, `contact`) |
| `#/trips` | All upcoming departures (same data and rules as the home section) |
| `#/hajj` | Hajj seasons, packages, how to register |
| `#/guide` | Guide (clients; visitors see a sign-in prompt) |
| `#/login` `#/signup` `#/forgot` `#/reset?t=<token>` `#/first-login` | Accounts |
| `#/account` | Client home: countdown, contract summary, next action, trip now when travelling |
| `#/account/contract` `#/account/bookings` `#/account/book/<tripId>` `#/account/hajj` `#/account/trip-now` `#/account/alerts` `#/account/settings` | Client pages |

### 6.2 Old links (handled on first load and on every `hashchange`, because `notificationclick` navigates an open window)

| Old hash | New |
|---|---|
| `#reset=<token>` | `#/reset?t=<token>` |
| `#my-bookings` | `#/account/bookings` |
| `#my-contract` | `#/account/contract` |
| `#my-trip-now` | `#/account/trip-now` |
| `#my-hajj` | `#/account/hajj` |
| `#my-trips` | `#/account` |
| `#chat` | `#/account` with the chat open |
| `#booking-requests`, `#place-requests`, `#my-place-requests` | `/staff/` + same hash (staff) |
| any other `#<id>` (offer buttons, old bookmarks) | `#/` and scroll to the home section with that id |

## 7. Architecture

### 7.1 Files and modules
`frontend-next/` beside `frontend/` during the preview. `index.html` loads, in order:
`js/app-config.js` (empty in the browser; the app build writes `window.FF_APP_SERVER` there),
`vendor/gsap.min.js`, `vendor/ScrollTrigger.min.js`, `vendor/lenis.min.js` (classic, `defer`),
`js/i18n.js` (classic script with globals, see 7.3), then `js/main.js` (`type="module"`).
Modules: `js/core/` (api, session, router, i18n access, format, html), `js/ui/` (header, side menu, sheet, toast,
skeleton, chat, ask widget, file picker, back-button), `js/pages/` (one per route, imported when the route opens),
`js/motion/` (presets ported from `frontend/js/animations.js`, which already has the durations, easing,
reduced-motion handling, Lenis, word reveals, staggers, route lines and count-ups: reuse them, don't reinvent).

### 7.2 core/api.js contract (copied from today's `apiFetch`, `frontend/js/app.js` 75-197)
- `API_BASE`: `FF_APP_SERVER + '/api'` in the native app; `http://<host>:5000/api` on a local host or port
  3000/3001; otherwise `location.origin + '/api'`.
- Every request: `credentials: 'include'`; every non-GET request sends `x-ff-request: 1` (without it the server
  answers 403 to cookie logins, `backend/lib/security.js` 31-35); native also sends `Authorization: Bearer ff_token`;
  FormData sets no Content-Type.
- 401: clear `ff_user`/`ff_token`, show the off-hours text when `offHours`, go to `#/login`.
  403 with `mustChangeLogin`: go to `#/first-login`. Errors are `{error, field?, index?}`.
- On load: move a legacy `ff_token` to the cookie with `POST /api/auth/session` (text/plain), not in the app.
  Store the `token` returned by password change and first login (app only).
- Logout: `POST /api/push/unsubscribe` first, then `POST /api/auth/logout`.
- No "am I logged in" calls to `/api/auth/*` (Nginx allows 10 a minute); the session comes from `ff_user` plus 401s.

### 7.3 Shared text and helpers (no copies that drift)
- `js/i18n.js` stays a classic script defining `LANG`, `STRINGS`, `ABOUT_LIST`, `LOCATIONS`, `FAQS` (modules read the
  globals). One file serves both sites: during the preview the preview server sends `frontend-next/js/i18n.js` to the
  staff pages too; after the switch `frontend/staff/index.html` loads `../js/i18n.js`. New keys are added to that one
  file in both languages. `backend/test/i18n.test.js` reads a list of paths (the root file, plus the old file until
  the switch).
- `core/format.js` is a port of the old helpers (`toArabicDigits`, `localizeNumber` with ٫, `fmtMoney`, `fmtDate`,
  `fmtHijri`, phone formatting); a unit test fixes their output for both languages.
- `core/html.js`: a tagged template that escapes every value; no unescaped data in `innerHTML`.
- Pricing never moves to the browser: clients see no prices (section 2).

### 7.4 Staff hand-off and the old frontend (allowed small changes)
- Preview: `frontend-next/preview-server.js` (Node, no packages) serves `frontend-next/` at `/` and `frontend/` at
  `/staff/` on port 3001, so both share one origin (localStorage, cookie). Phones on the office Wi-Fi open
  `http://<pc-address>:3001` (the dev CORS rule already allows local-network addresses).
- New login, staff result: write `ff_user` exactly as `data.user` (and `ff_token` in the app), set sessionStorage
  `ff_view = {"v":"portal"}`, then `location.href = '/staff/'`. A client who reaches `/staff/` goes to `/#/account`.
- Old `frontend/js/app.js` changes, only when served under `/staff/`: open the portal on load when `ff_user` is staff
  (also in the native app); logout and "Home" go to `/`; register the service worker as `../sw.js` with scope `/`
  (one worker for the whole site, so staff push subscriptions are kept); the old `index.html` loads
  `js/app-config.js` and `../js/i18n.js`.
- Staff push links: `backend/lib/push.js` and `backend/routes/placeRequests.js` send `./staff/#…` instead of `./#…`;
  the 6.2 table also redirects the old forms for notifications already delivered.

### 7.5 Service worker, cache and CSP
- One root `sw.js` (the new site's) keeps today's `push` and `notificationclick` handlers unchanged and bumps its
  cache name at the switch.
- Nginx: `/js/` and `/css/` get `Cache-Control: no-cache` (ETag revalidation, so new modules are never mixed with
  old ones); `vendor/`, images and fonts keep long caching. New `/staff/` locations: `index.html` and the page no-cache.
- CSP: `'unsafe-inline'` stays for now because the staff pages use inline handlers. The new site has no inline
  scripts or handlers (the app server address moved to `js/app-config.js`), so a stricter CSP for `/` alone can come
  after the switch.

### 7.6 Phone app build
`app/build-www.js` gets the source folder from `FF_SRC` (default `frontend`), writes `js/app-config.js` (no inline
script) in the site and in `staff/`, and stops if either file is missing. Staff in the app use `/staff/` inside the
app bundle with the same server address.

## 8. Motion plan

GSAP + ScrollTrigger + Lenis from `vendor/` (no outside servers), presets ported from `frontend/js/animations.js`.
Durations: fast 0.16 s, enter 0.45 s, page 0.5 s; out-easing for entering, in-easing for leaving.

| Moment | Motion |
|---|---|
| Opening (app and installed PWA only, as today) | logo video, then the hero |
| Hero | headline words rise from a mask; the journey line draws under it; photo uncovers from the centre |
| Scrolling | headings rise word by word; cards stagger in (max 8); facts count up; hero photo drifts; thin reading line |
| Departures | each card's route line draws from departure to return (right-to-left in Arabic) |
| Page changes | View Transitions API cross-fade, header still; fallback: quick fade |
| Booking steps | the journey line advances step by step |
| Contract | paid % bar fills; installment rows settle in |
| Trip now | the stage dot moves to the current stage |
| Feedback | buttons press in; saved items pulse; invalid fields shake gently; skeletons while loading |
| Windows | sheets slide up on phones, pop in on desktop |
Reduced motion: no movement; instant states and short fades only.

## 9. Quality bar

- Speed (Lighthouse mobile, throttled 4G, Moto G class): LCP ≤ 2.5 s, CLS < 0.1, TBT < 200 ms; first-load JS of our
  own ≤ 120 KB gzip (vendor animation libraries load deferred and are not on the first paint path).
- Accessibility: WCAG 2.1 AA, checked with the design accessibility review and Playwright; 44 px targets; labels and
  focus ring; screen-reader names in both languages.
- RTL/LTR: logical properties only; Arabic digits and the Arabic decimal sign in Arabic; `dir="ltr"` islands for
  phones, codes and contract numbers; screenshots at 390 px and 1440 px in both languages for every page.
- Privacy: no client data in URLs, logs or analytics; screenshots for review use fake data only (`ZZTEST-`).

## 10. Alternatives considered

| Option | Why not chosen |
|---|---|
| Restyle the current frontend in place | Keeps the single 9,000-line script and the override layers the owner wants gone; no clean preview |
| A framework (React/Vue) with a build step | Adds a toolchain the deploy and the phone app build don't have; plain modules meet the needs |
| Rebuild staff screens too, now | Doubles the work and the risk; the owner chose public + client first |
| Separate subdomain for staff | Needs DNS, certificates and cookie changes; `/staff/` on the same origin keeps logins working |

## 11. Risks and mitigations

| Risk | Mitigation |
|---|---|
| A client feature silently lost | Section 5 checklist walked item by item in Stage 4; Playwright test per flow |
| Logged-in saves fail (CSRF header) | api.js contract 7.2; a test that a cookie POST without the header gets 403 and with it succeeds |
| Staff can't reach their screens or push links open the wrong site | 7.4 hand-off; push URL change; old-link table; staff tests on load and on hashchange |
| Old and new files mixed in browsers | `/js` `/css` no-cache; service worker cache bump at the switch |
| Phone app breaks | build-www change with a check; client and staff login tested in an `FF_SERVER` test build before the switch |
| Bad switch | Rollback: git tag `before-frontend-switch`; move the folders back and restore the Nginx file; the root `sw.js` of the old site is network-first, so browsers pick it up on the next visit; app: keep the previous build to reinstall |

## 12. Owner decisions (2026-12-02)

1. Latin font: Instrument Sans.
2. Fees stay hidden from clients in bookings (as today).
3. Logo video intro: only in the app and the installed PWA (as today).
4. Plan approved; Stage 1 started.

## 13. Detailed Implementation Plan

Every stage ends with: a preview the owner opens on computer and phone (`http://<pc-address>:3001`), the server tests,
the stage's Playwright tests, Codex and Ponytail reviews, and a commit. Fake data only.

### Stage 1 - Foundation and home page
| Path | Change |
|---|---|
| `frontend-next/index.html`, `css/{tokens,base,components}.css`, `css/pages/home.css` | Create |
| `frontend-next/js/{main.js, core/*, ui/*, motion/*, pages/home.js}`, `js/app-config.js`, `js/i18n.js` (moved copy + new keys) | Create |
| `frontend-next/{vendor,assets,manifest.webmanifest,sw.js}` | Copy; `sw.js` same handlers, new cache name |
| `frontend-next/preview-server.js` | Create (serves `/` and `/staff/` on 3001) |
| `backend/test/i18n.test.js` | Modify: list of i18n files |
| `backend/test/format.test.js` | Create |
| `e2e/playwright.config.js` | Modify: second project `next` (preview server on 3101) |
| `e2e/tests/next-home.spec.js` | Create: home renders EN/AR, language switch, offers/hajj hidden when empty, contact form (fake), old `#<id>` scroll |

### Stage 2 - Accounts, hand-off and client home
| Path | Change |
|---|---|
| `frontend-next/js/pages/{login,signup,forgot,reset,first-login,account,contract,alerts,settings,trip-now}.js`, `ui/chat.js` | Create |
| `frontend/js/app.js`, `frontend/index.html` | Modify: 7.4 staff-mode changes, `app-config.js`, `../js/i18n.js` under `/staff/` |
| `backend/lib/push.js`, `backend/routes/placeRequests.js` | Moved to Stage 4 (the switch): until then the live staff site is at `/`, so `./staff/#…` links would break; the new router already sends the old staff links to `/staff/` |
| `app/build-www.js` | Modify: `FF_SRC`, `app-config.js` in site and `staff/` |
| `e2e/tests/next-accounts.spec.js` | Create: login, CSRF header check, first login, staff hand-off to `/staff/`, every 6.2 link on load and hashchange, logout |

### Stage 3 - Booking, Hajj, guide, departures
| Path | Change |
|---|---|
| `frontend-next/js/pages/{book,bookings,hajj,account-hajj,guide,trips}.js` | Create (rules 5.17 and 5.19 exactly) |
| `e2e/tests/next-booking.spec.js` | Create: happy path with papers, duplicate booking refused, nights-short disables send, men/women choice |
| `e2e/tests/next-hajj.spec.js` | Create: apply with ID and with passport, field errors on the right person, papers, cancel |

### Stage 4 - Parity, quality, switch (after the owner approves)
| Path | Change |
|---|---|
| `frontend/` → `frontend/staff/` and `frontend-next/` → `frontend/` | Move (git mv), tag `before-frontend-switch` first |
| `deploy/nginx-fourferrets.conf`, `deploy/nginx-headers.inc` | Modify: `/js` `/css` no-cache, `/staff/` locations |
| `backend/server.js` | Modify: `SERVE_FRONTEND` also serves `/staff/` |
| `e2e/playwright.config.js`, `e2e/support/login.js`, existing specs | Modify: new page selectors; staff spec follows `/staff/` |
| Checks | Section 5 walk-through; accessibility review; Lighthouse targets; OWASP audit; app test build with client and staff login |
