# Implementation readiness review: frontend-rebuild.md, section 11

Reviewer: EGM Goldfish (Implementation Readiness + Codebase Details), Mode: REVIEW, 2026-12-02.
Scope: `docs/designs/frontend-rebuild.md` section 11 (lines 181-206), checked against sections 5-9 and the real code.
Standard: implementation-readiness-standard.md (zero-decision rule, phased stable checkpoints, file boundary, actionable steps, test plan).

Verdict: **Not ready.** Section 11 is a list of stage headings. It names no files, data shapes or test cases. Several of its claims about current behaviour are wrong in ways that would break login, the staff hand-off, staff push notifications, the phone app build or the client booking rules.

Counts: 5 Blockers, 11 Major, 6 Nits.

---

## Blockers

### B1. The API client contract is missing: without the `X-FF-Request` header every logged-in change fails
- **Where:** Stage 1 "core modules (api, session …)" (line 186); section 7 (lines 128-133); 5.11 (line 79).
- **Problem:** The plan never says how `js/core/api` must talk to the server. The server refuses any non-GET request that logs in with the cookie unless it carries `x-ff-request: 1`. Without that header, every POST/PUT/PATCH/DELETE (booking, link contract, chat, upload, profile, password, delete account, push subscribe) returns 403 "Request refused". The other rules the new client has to copy are also undocumented:
  - `API_BASE`: native uses `FF_APP_SERVER` + `/api`. A local host, port 3000 or `file:` uses `http://<host>:5000/api`. Anything else uses `origin + /api`.
  - Every request uses `credentials: 'include'`.
  - In the phone app only, `Authorization: Bearer <ff_token>` is sent (cookies do not work there).
  - FormData uploads must not set Content-Type.
  - On 401: clear `ff_user`/`ff_token` and show the off-hours text when `data.offHours`.
  - On 403 with `mustChangeLogin`: go to the first-login screen.
  - Errors are `{ error, field?, index? }`.
- **Evidence:** `backend/lib/security.js:8,31-35`; `backend/middleware/auth.js:47-54,80`; `frontend/js/app.js:75-78,104-109,114-120,155-197`; `backend/routes/me.js:117-122`; `backend/routes/auth.js:202`.
- **Fix:** Add a "core/api.js contract" subsection to Stage 1 that lists the rules above word for word. Also list the session rules:
  - On load, move the legacy `ff_token` with `POST /api/auth/session` (text/plain body), but not in the app (`app.js:7566-7570`, `auth.js:218-224`).
  - Store the new `token` returned by `PUT /api/me/password` and `POST /api/me/first-login` in the app (`me.js:113,185`; `app.js:474,1042`).
  - Logout calls `POST /api/push/unsubscribe` first, then `POST /api/auth/logout` (`app.js:649-653,7758-7766`).
  - Add a unit or e2e test: a cookie-session POST without the header gets 403; with the header it succeeds.

### B2. The staff hand-off does not work as described, during the preview or after the switch
- **Where:** Stage 2 "staff redirect" (line 192); section 7 (lines 140-142).
- **Problem:**
  1. **Preview.** `localhost:3001` and `localhost:3000` are different origins, so the old site at :3000 cannot see the `ff_user` the new site saved in localStorage. The old site only builds its session from `ff_user`; it never asks the server. Staff land logged out even though the cookie is valid.
  2. **`#portal` hash.** The old site has no handler for `#portal`. `restoreView()` returns as soon as any hash is present, so `/#portal` shows the old public home page, not the portal.
  3. **After the switch.** `/staff/` is the same origin, but the old app only shows the portal if `ff_user` has the exact shape `{username, name, role, position, department, level, mustChangeLogin}` (the `publicUser()` response), and only if sessionStorage `ff_view` says `{v:'portal'}`.
  4. **Phone app.** In the app, `initNativeApp()` always calls `goSite()`, so staff land on the old public home.
  5. **Logout and links.** Logging out on `/staff/`, or using its nav, shows the OLD public site and the old client login.

  Fixing any of these means changing the old frontend, which section 2 says stays unchanged (line 28-29).
- **Evidence:** `frontend/js/app.js:110-120` (ff_user), `7559-7564` (init from ff_user only), `7520-7541` (restoreView, hash wins), `8411-8412` (native goSite), `649-668` (logout); `backend/routes/auth.js:32-44,179` (publicUser and the admin user shape); grep finds no `#portal` handler in app.js.
- **Fix:** Decide and write down the mechanism:
  - The new login writes `ff_user` exactly as `data.user` (and `ff_token` only when native), sets `sessionStorage.ff_view = '{"v":"portal"}'` and does `location.href = '/staff/'` with no hash.
  - For the preview, drop the cross-port redirect. Either serve the old site under `frontend-next/staff/` (a copy) or say plainly that staff log in on :3000 during the preview.
  - List the small, allowed changes to the old `app.js`: open the portal when `/staff/` is loaded with a session, including native; after logout, `location.href = '/'`; nav links point to `/`.
  - Change the non-goal wording to allow them.

### B3. Staff push notifications and several notification links break after the switch
- **Where:** Stage 4 switch (lines 204-206); section 6 old anchors (lines 122-123); 5.10 service worker.
- **Problem:**
  - Staff subscriptions belong to the service worker registered at scope `/`. Staff push URLs are relative to that scope: `./#booking-requests`, `./#place-requests`, `./#my-place-requests`. After the switch the root SW belongs to the new client site, so tapping a staff notification opens the client site.
  - The old staff site at `/staff/` registers `sw.js` relatively, which gives a new registration at `/staff/sw.js`. `pushCurrentSub()` then reports "off" and staff end up with duplicate subscriptions.
  - The anchor list in the plan leaves out `#my-trips` (sent by the `tripAdded` push) and all three staff anchors.
  - `notificationclick` calls `client.navigate(url)` on an already-open window. The router must therefore map legacy hashes on `hashchange` too, not only on first load.
- **Evidence:** `backend/lib/push.js:61,90-106`; `backend/routes/placeRequests.js:51,107`; `backend/lib/tripUpdates.js:77`; `frontend/sw.js:31-54`; `frontend/js/app.js:300,7700-7704,7735,7768-7787,7960-7967`.
- **Fix:**
  - The new root `sw.js` must keep the `push` and `notificationclick` handlers unchanged.
  - Add a redirect table: `#booking-requests|#place-requests|#my-place-requests` → `/staff/` + hash, and `#my-trips` → `#/account`.
  - Either change the staff push URLs in `push.js` and `placeRequests.js` to `./staff/#…`, or handle them in the new router. List the file that changes.
  - Decide whether `/staff/` keeps its own SW. Recommended: the old `app.js` registers `../sw.js` with scope `/`, or skips registration.
  - Add tests for each legacy hash, on load and on hashchange.

### B4. The phone app build breaks and the staff portal in the app is undefined
- **Where:** section 7 phone app (line 143); Stage 4 "`build-www.js` source path" (line 205).
- **Problem:**
  - `build-www.js` throws unless `index.html` contains exactly `<script src="js/i18n.js"></script>`, and it injects an **inline** `<script>` for `FF_APP_SERVER`. With ES modules this anchor will probably not exist, and the inline script conflicts with the goal of dropping `'unsafe-inline'`.
  - After the switch, `SRC = frontend` copies `frontend/staff/` (the whole old site, about 9k lines) into the app. Only the root `index.html` gets `FF_APP_SERVER`, so the staff page in the app falls back to `https://fourferrets.net` even in `FF_SERVER` test builds.
  - During the preview, a staff login inside an app built from `frontend-next` redirects to `http://localhost:3000/#portal`, which does not exist on a phone.
- **Evidence:** `app/build-www.js:8,12,16-31`; `frontend/js/app.js:75`; `app/capacitor.config.js:9-10`.
- **Fix:**
  - Specify the new injection anchor: for example a `<script src="js/app-config.js">` placeholder that build-www overwrites with `window.FF_APP_SERVER=…`, with no inline script.
  - Also inject into `staff/index.html`, or exclude `staff/` from the app and decide what staff see in the app.
  - Make `SRC` an env or argument, not a hand edit.
  - Add "`npm run build` in `app/` succeeds and the app logs in as client and staff against `FF_SERVER`" as an explicit check in Stages 2 and 4.

### B5. The booking flow spec contradicts the real client rules and would expose fees
- **Where:** Stage 3 (lines 197-198); 5.15-5.16 (lines 86-90); section 6 `#/account/book` steps (line 116); section 8 "totals count" (line 156).
- **Problem:** The client booking window has no rooms step, no hotel choice, no extra-nights input and no totals.
  - The room plan is computed automatically: one room per up to 4 people, infants not counted, chunks of 4 when more than 6.
  - `hotels` and `extraNights` are never sent.
  - `cbTotal()` is dead code.
  - The server removes every fee, discount and payment field from `/api/me/reservations` ("Customer Service tells the client the fees"), so "discount, payments" on My bookings (5.15) and "totals" (5.16, section 8) cannot be built without new APIs, or would show prices the business hides.

  The rules that actually exist and must be kept are not listed:
  - Usable contracts: `!blocked && status !== 'cancelled'`.
  - The first traveller's name is pre-filled from `clientName`.
  - Maximum travellers: `maxTravelers || pax`.
  - Gift contracts may tick only `visa`, `visaOnly` and `ticket`; extras with `unit === 'night'` and `auto` extras are hidden.
  - The shared-room gender picker shows only when `pax === 1 && !gift && people.length === 1`, and defaults to `roomGender`.
  - The nights needed are calculated; submit is disabled when the contract has too few nights left.
  - Names are required; photos are optional.
  - Papers are uploaded after the booking is created, one by one, with a list of failures. Limit 6 MB; types jpeg/png/webp/pdf.
  - With no contract, the window shows the link-contract form.
  - Age options come from `GET /api/lists`, which the plan never mentions.
- **Evidence:** `frontend/js/app.js:5980-6125`, `2546-2554`, `5867`, `344-348`; `backend/routes/me.js:202-213,252-264,268-280`; `backend/routes/bookingDocs.js:49-65`; `backend/lib/privateDocs.js:12,27`.
- **Fix:**
  - Replace 5.16 and the Stage 3 bullet with the rules above.
  - Steps: contract → travellers (with extras and papers) → review → sent. Drop "rooms & extras" and "totals".
  - Remove "discount, payments" from 5.15, or raise them as an owner question.
  - Keep the request body exactly `{contractNo, scheduleId, notes, roomPlan, gender, travelers:[{name, age, extras}]}`.

---

## Major

### M1. Nginx caches JS for 7 days, which breaks module updates and the switch
- **Where:** Stage 4 switch; section 7 (ES modules, no bundler).
- **Problem:**
  - Every `.js`/`.css` file gets `expires 7d; Cache-Control public`, and the plan keeps stable file names.
  - After each stage deploy, browsers mix old and new modules. At the switch, `/js/i18n.js` (and `/css/*`) change content at the same URL, while `index.html` is no-cache.
  - The SW is network-first but still reads through the HTTP cache.
  - There is no `/staff/` location: `/staff/index.html` and `/staff/sw.js` get no no-cache header. Only the exact `/index.html` and `/sw.js` locations have one.
- **Evidence:** `deploy/nginx-fourferrets.conf:62-65`.
- **Fix:**
  - Specify cache busting: version query strings written by a small release script, or `Cache-Control: no-cache` for `/js/` and `/css/` (ETag revalidation).
  - Write out the exact `/staff/` location blocks (index.html and sw.js no-cache, CSP for staff).
  - Name the `deploy/nginx-fourferrets.conf` diff.

### M2. Dropping `'unsafe-inline'` would break the staff portal and the app injection
- **Where:** section 7 security headers (lines 138-139).
- **Problem:** One CSP covers every page: nginx at server level, and `server.js`/`security.js` when `SERVE_FRONTEND=1`. The old staff site under `/staff/` relies on inline `onclick` handlers throughout. The new site's own head scripts (pre-paint RTL, intro flag) and the build-www injection are also inline.
- **Evidence:** `deploy/nginx-headers.inc:81`; `backend/lib/security.js:40-55`; `backend/server.js:87-93`; `frontend/index.html:26-36`; `frontend/js/app.js:7612` (one example of many inline handlers).
- **Fix:** Decide where the stricter CSP applies (root only), how `/staff/` keeps `'unsafe-inline'` (an nginx location plus a path check in `security.js`), and move the head scripts to external files. Otherwise state that `'unsafe-inline'` stays for now.

### M3. The i18n file format and its test are undecided
- **Where:** section 7 text (lines 134-135); Stage 1 "i18n test covers the new file" (line 189).
- **Problem:**
  - The test loads i18n.js with `vm.runInNewContext(src + ';({ STRINGS, ABOUT_LIST, LOCATIONS, FAQS })')`, which only works for a classic script with top-level globals. An ES-module `export` would be a SyntaxError.
  - At the switch, `frontend/js/i18n.js` becomes the new file, and the staff copy moves to `frontend/staff/js/i18n.js` with its staff keys.
  - build-www.js also anchors on this file's script tag (see B4).
- **Evidence:** `backend/test/i18n.test.js:9-10`; `frontend/js/i18n.js:7-34,1413-1419`.
- **Fix:** State that i18n.js stays a classic script that sets globals, which modules read. Give the exact test change (a list of paths: `frontend/js/i18n.js`, `frontend-next/js/i18n.js`, then after the switch `frontend/js/i18n.js` and `frontend/staff/js/i18n.js`).

### M4. Offer button links in the database use free-form `#section` anchors
- **Where:** section 6 old-anchor mapping; 5.3 "external or in-page links".
- **Problem:** The offer validator accepts any `#[A-Za-z][\w-]*`, and staff keep creating such links in the old portal (its own hint says "#schedule"). A fixed list of anchors misses existing values such as `#about`, `#locations`, `#contact`, `#faq` and `#hajj`. A hash router would also treat them as unknown routes.
- **Evidence:** `backend/routes/offers.js:53,60-63`; `frontend/js/app.js:377-381` (goSiteAnchor).
- **Fix:** Add a rule: any hash that does not start with `#/` and is not in the mapping table scrolls to the home section with that id. Fix the section ids of the new home page to the old ones (`about`, `locations`, `schedule`, `contact`, `faq`, `offers`, `hajj`).

### M5. No file boundary list
- **Where:** section 11 as a whole.
- **Problem:** No exact repo-relative files are listed as Create, Modify or Delete. Existing files that must change but are not named:
  - `app/build-www.js`
  - `deploy/nginx-fourferrets.conf` and `deploy/nginx-headers.inc`
  - `backend/test/i18n.test.js`
  - `e2e/playwright.config.js` and `e2e/support/login.js`
  - `frontend/sw.js` (or the new one)
  - `backend/lib/push.js` and `backend/routes/placeRequests.js` (B3)
  - `backend/lib/security.js` and `backend/server.js` (M2)
  - the old `frontend/js/app.js` (B2)
  - `frontend/manifest.webmanifest`
- **Fix:** Add a per-stage table: path | Create/Modify/Delete | what changes.

### M6. No test plan per stage; the existing e2e tests break on day one of the preview
- **Where:** Stages 1-3 say "tests"; only Stage 4 says "port and add Playwright tests" (line 202).
- **Problem:**
  - Playwright serves `frontend/` on port 3100 with `reuseExistingServer: true`, so it never touches `frontend-next`.
  - The specs depend on old DOM: `#portal-auth`, `getByTestId('login-form')`, `#clientScheduleList .sched-card`, the "Reserve this trip" button, `getByRole('dialog')`, `[data-p="name"]`, `#cbError`, the nav "Dashboard sections".
  - After the switch, the staff spec must follow the redirect to `/staff/`.
- **Evidence:** `e2e/playwright.config.js:17-31`; `e2e/support/login.js:9-17`; `e2e/tests/client-booking.spec.js:34-70`; `e2e/tests/staff-edit-contract.spec.js:81-106`.
- **Fix:**
  - Add a second Playwright project (or env `FF_E2E_SITE`) that serves `frontend-next` on a fixed port.
  - Fix the `data-testid`s the new pages must keep.
  - List the test cases per stage: Stage 1 home, language switch, contact form. Stage 2 login, first login, the CSRF check, staff redirect, legacy hashes. Stage 3 booking happy path, duplicate booking, nights-short disabled, papers upload, Hajj apply. Stage 4 the switch smoke test and the app build.
  - Keep the fake-data rule (`ZZTEST-`).

### M7. No data shapes for the API responses the pages render
- **Where:** Stages 2-3.
- **Problem:** The plan cites endpoints but no request or response fields.
  - Example: the contract page needs `GET /api/me/contract` → a single most-recent contract (client view) with `computed.{paidPercent, totalPaid, installmentsBalance, nextDue{date,amount}, overdueCount, schedule[{no,dueDate,amount,paid,state}], totalInstallments, nightsBalance, status}`.
  - 5.13 says "several contracts", but the dashboard shows only the most recent one. Only `/me/contracts` (a booking-oriented shape) lists all of them.
  - The same gap applies to `/me/trip-now`, `/hajj/public`, `/hajj/mine` and `/me/reservations`.
- **Evidence:** `frontend/js/app.js:1258-1395`; `backend/routes/me.js:30-51,190-213,268-280`; `backend/routes/hajj.js:233-253`.
- **Fix:** Add an endpoint-to-page table with the fields used. Decide whether "several contracts" means a picker built from `/me/contracts` (new behaviour, owner question) or stays as today.

### M8. Phone-app behaviours are missing from the inventory
- **Where:** 5.24 (line 98); Stage 2/4.
- **Problem:** Today the app has:
  - an Android back-button chain: dialog, modal, bell, chat, portal → home, scroll top, exit. A hash router must fit into this chain.
  - StatusBar style and colour.
  - SplashScreen hide.
  - an offline bar (`app.offline`).
  - "the app always opens on Home".
  - the intro video only in the app or the installed PWA.

  Section 8 changes the intro to "every first visit" without listing it as a change.
- **Evidence:** `frontend/js/app.js:8403-8441`; `frontend/index.html:29-36`.
- **Fix:** Add these to the section 5 list and to Stage 2/4. Write down the back-button rule for the hash router.

### M9. The "Notifications page" has no backing API
- **Where:** 5.21; route `#/account/notifications` (line 119).
- **Problem:** No client notification-list endpoint exists. The client side today is only the push box: states `needHttps`, `iosInstall`, `unsupported`, `blocked`, `on`, `off`, plus enable, test and disable. Push is turned off in the native app.
- **Evidence:** `backend/routes/push.js:1-42`; `frontend/js/app.js:7687-7756`.
- **Fix:** Define the page as exactly the push box with those states, or move "notification history" to the open questions, since it is a new API and a stated non-goal.

### M10. localStorage and sessionStorage keys must stay compatible
- **Where:** Stage 1/2.
- **Problem:**
  - Returning visitors and the e2e tests rely on `ff_lang` ('ar'/'en'), `ff_cookie_ok`, `ff_install_dismissed`, `ff_user`, `ff_token`, sessionStorage `ff_view`, and `ff_seen_*` (staff).
  - The e2e init script sets `ff_cookie_ok` and `ff_lang`.
  - The new router must also handle `#reset=<64 hex>` (the email link format).
- **Evidence:** `frontend/js/app.js:101-124,206,277-287,7520,7575,7578,8199-8212`; `e2e/support/login.js:10`; `backend/routes/auth.js:261,280`.
- **Fix:** List the kept keys in the Stage 1 core/session spec.

### M11. Hajj rules are not specified
- **Where:** Stage 3 "Hajj pages (… apply, my applications, papers)" (line 199).
- **Problem:** These rules are undocumented:
  - Up to 10 people per application.
  - At least three names per person.
  - A national ID is 14 digits; birth date and gender are derived from it. A passport needs a birth date and gender.
  - The first person's mobile is required, as `01` plus 9 digits.
  - The relation list.
  - Terms must be agreed to when the season has terms.
  - Package filtered by `forLottery`/`forDirect`; the lottery must be open.
  - Error `{error, index, field}` mapped to the right person and field.
  - Papers per person: `idFront`, `idBack`, `photo`, or `passport`, `photo`. Up to 6 MB.
  - Cancel only when `registered`/`booked` and nothing has been paid.
  - Papers are uploaded one by one after creation, with a list of failures.
  - Viewing a paper opens a blob window.
- **Evidence:** `backend/routes/hajj.js:32-33,64-96,159-176,255-269,592-645`; `frontend/js/app.js:5708,5835,5866-5947`.
- **Fix:** Add a Hajj rules subsection as for B5.

---

## Nits

- **N1. Client paper removal.** 5.15 says clients can remove papers. The client UI today only views, uploads and replaces (no remove), although the API allows DELETE. Decide whether removal is new behaviour (`frontend/js/app.js:6128-6145`; `backend/routes/bookingDocs.js:76-84`).
- **N2. No session-check endpoint.** There is no "am I logged in" endpoint. Do not build session checks on `/api/auth/*`: Nginx limits it to 10 requests a minute per address. Use `ff_user` plus 401 handling, or `/api/me/profile` (`deploy/nginx-fourferrets.conf:8,45-48`).
- **N3. Static server and module names.** The Stage 1 "static server script on 3001" has no file named (proposal: `frontend-next/package.json` with `npx --yes serve -l 3001 .`). Name modules `.js`, not `.mjs`: the Nginx static regex and the cache rules only match `.js`.
- **N4. Vendor libraries and offline list.** "Already vendored in `frontend/vendor/`": `frontend-next` needs its own copy, because `frontend/` moves to `staff/` at the switch. The SW `SHELL` list must be rewritten for the module files, and routes loaded on demand will not work offline unless they are precached (`frontend/sw.js:4-6`).
- **N5. Phone formats.** Section 9 points to dualkit (Gulf) phone formats, but the server validates Egyptian mobiles (`01` + 9 digits) for link-contract and Hajj (`backend/routes/me.js:234-236`; `backend/routes/hajj.js:90`). Name the Egyptian rule.
- **N6. Preview and rollback details.**
  - Previewing on a phone means plain http on the LAN IP. Service worker, push and install cannot be tested there because they need a secure context. CORS allows LAN origins only when not in production (`backend/server.js:37,46`).
  - Rollback by "moving the folders back" does not undo the SW or HTTP caches (M1), or staff push re-registrations (B3). Add those steps.
