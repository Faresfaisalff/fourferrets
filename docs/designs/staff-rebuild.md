# Staff dashboard rebuild

Status: draft 3 (2026-12-02), owner decisions in (section 12), Codex review folded in (section 8.1). Stages 1-5
built (preview at `/staff-next/`). Stage 6 checks done: phone-app support added (back button, launch
screen, offline bar), accessibility (axe, WCAG 2.1 AA) clean on every section in both languages, security
review of the browser code, app files build. Switched (owner's go-ahead, 2026-12-03): the rebuilt dashboard is at `/staff/`; the first dashboard is kept
in the git tag `before-staff-switch`. The Admin screens are tested with
made-up server answers (the only Admin is the built-in account, whose password is a server secret).

## 1. Why

The public site and client area are new (`frontend/`). The staff dashboard is still the first site, moved to
`frontend/staff/`. That site is one page (`index.html`, 954 lines), one script (`js/app.js`, 9,138 lines) and one
stylesheet (`css/style.css`, 2,782 lines). About a third of that script is now dead weight: the public pages and
the client area, which clients no longer reach. Every screen is an `innerHTML` string with inline `onclick`
handlers. It looks like the old site, not like the new one.

The owner wants the staff dashboard rebuilt in the new design, with the same care as the client area.

## 2. Goals and non-goals

Goals
- A new staff dashboard in the new brand system (the tokens, type and components of `frontend/`), Arabic (RTL)
  and English (LTR) equal.
- Every staff feature keeps working with the same rules (section 5). The server stays as it is.
- Made for daily work: fast to scan, dense tables, keyboard friendly, works on a laptop first and on a phone.
- Each employee sees only what the Admin gave them (section 5.1). The new code never shows more than today.
- One codebase: the dashboard reuses `frontend/js/core/*` (api, session, i18n, html, format, lists, papers) and the
  shared `frontend/js/i18n.js`. No second copy of these.

Non-goals
- New business features or changed rules. Anything new is an owner question.
- Changing the printed papers' content (contract print, receipts, reports): they move as they are and only get
  the new letterhead if the owner wants (section 12).
- Changing the server. If a gap is found, it is listed and asked about first.

## 3. Users and their jobs

Everyone below is an employee whose access is set one by one by the Admin (no departments):
- Customer Service: find a contract, book trips for clients, approve client booking requests, answer chats, Hajj.
- Accounting and collection: record payments and installments, extensions, receipts, overdue lists, collectors.
- Sales and HR: add contracts, edit their own.
- Managers: summary money totals, reports, trips schedule, inbox, every booking.
- Tour guides: trip follow-up (statuses and messages to everyone on a trip).
- The Admin: everything, plus employees and their access, offers, prices, Hajj seasons, backups, the security log,
  dropdown lists, hotels.

## 4. Look and feel

- The new site's brand: deep red, cream, Fraunces (headings only), Instrument Sans and Cairo for text and numbers.
- A work tool, not a brochure: neutral surfaces, the red kept for the main action and the selected item, tabular
  numbers, compact rows (36-40 px), clear status colours that also carry a word (never colour alone).
- Layout on a laptop (owner decision): a side menu with the sections (only the ones this employee has), a top bar with search,
  the bell, language and the account menu, and the work area. On a phone: the menu folds into a drawer and tables
  turn into cards.
- Motion: rich, everywhere it helps, never in the way (section 8).

## 5. Behaviour inventory (must keep, same rules)

Line numbers point at `frontend/staff/js/app.js` today.

### 5.1 Access (everything else depends on it)
1. `GET /api/permissions/me` (1945) decides what is shown: `read/add/edit (none|own|all)`, the contract parts
   (`client, idNumber, contract, payments, nights, team, cancellation, notes, account`) and 29 powers
   (`backend/lib/permissions.js` `EXTRAS`). The server also hides fields; the screen must match it, never guess.
2. A section without access is not in the menu and its address shows "no access". No access at all → the
   "Ask the Admin to give you access" card.
3. Working hours (6984-7022): outside them the server refuses; the screen shows the off-hours message.
4. `mustChangeLogin`: the first-login page (shared with the site, `#/first-login`) before anything else.

### 5.2 Contracts (3136-4890, 8061-8415)
5. Summary card with money totals (power `summary`), overdue shortcut.
6. Search (contract no, ref, name, phone, ID when allowed) with the search-field picker, exact number opens the
   contract, "switch between matches" bar, filters (status, office, collector, purchase type, overdue…), sort,
   paging, multi-select with "assign collector" (power `assignCollector`).
7. Contract window with tabs: details by part (hidden parts not shown), comments (add/delete), bookings of this
   contract, payments on the website (record/delete with `installments`/`deletePayments`), extension and undo,
   cancellation with refund calculation (`cancelContract`), block/unblock and archive (`block`), link/unlink a
   client account (`link`), print, receipts, collector pick, quick edit, full edit form.
8. New contract / edit form (4789-5184): plan rows, purchase types, recalculation, same-client warning (8241),
   next ref, field errors next to the field.
9. Import from Excel with preview and report (`import`), export to Excel with columns by part (`export`),
   client logins in bulk with download (`logins`).

### 5.3 Bookings (1986-3135, 3877-4193, 7796-8008)
10. Book a trip for a client (`reserve`): contract search, travellers with age/gender, hotels, rooms plan, extras
    and their fees, nights check, owed-money alert, discount request (`discount`).
11. Client booking requests waiting for approval (`approve`), with hotels, approve/decline with reason; the
    booking pop-up and counter (`bookingAlerts`).
12. Every booking, cancel (`bookings`); my bookings; unpaid extras list; payments towards extras (`payment`);
    discount requests and decisions (`approveDiscount`).
13. Rooms of a trip: rooms, beds, members, gift guests, move a member, shared-room size (`prices`), hotels list.
14. Place requests (ask for a seat on a full trip) and their answers; `#place-requests`, `#my-place-requests`.
15. Booking papers (view; private files are fetched as blobs, never public links).

### 5.4 Schedule and trips (5255-5381, 1614-1760, 6701-6830, 8609-8770)
16. Trips: add/edit/delete, nights, seats, photos upload/delete, extras prices per trip (`schedule`, `prices`).
17. Trip follow-up (`tripUpdates`): status, messages to everyone on a trip, tour guides with phone/WhatsApp.

### 5.5 Clients, chat, inbox (1505-1612, 1762-1922, 6525)
18. Client accounts (`clients`): list, detail, link/unlink contracts, new password.
19. Conversations (`chat`): list with unread, thread, send; polls only while open.
20. Inbox (`inbox`): contact-form messages.

### 5.6 Hajj (6176-6472)
21. Applications by season with filters, detail, actions (status), payments add/delete, receipt, papers, the draw
    (`hajjSeasons`), season editor (packages, prices, dates).

### 5.7 Reports (5382-5607)
22. Report picker, filters, table, print, download (`reports`).

### 5.8 Admin (6540-6700, 6831-7110, 7185-7242, 7600-7700, 8008-8053)
23. Offers on the website (`offers`): image, text in both languages, dates, on/off, delete.
24. Employees and access (Admin): create, details, position, working hours, access editor, on/off, delete.
25. Security log (audit), backups (make/download, `backups`), dropdown lists editor, hotels list.

### 5.9 Everywhere
26. Bell with alerts and per-section counters (`/api/alerts`, 60 s while visible), notifications page.
27. Push notifications on this device: turn on/off, test, forget device (`/api/push/*`).
28. Guide editing for employees with access (places, logo/photo upload, hide/delete, coordinates).
29. Old links from notifications: `#booking-requests`, `#place-requests`, `#my-place-requests` keep working.
30. The phone app: the dashboard runs inside the app at `staff/` (build-www already copies it).
31. Log out (push unsubscribe first), language switch, session expiry → `/#/login`.

### 5.10 Access map (Stage 1; every section is built against this table)

"Admin" always passes. The menu rule is in `staff-next/js/core/perms.js` `SECTIONS`; a section's address opens
only when its menu rule passes (otherwise the "no access" card). Inside a section each control checks its power.

| Section (address) | In the menu when | Powers inside the section | Server requests |
|---|---|---|---|
| Today (`#/`) | always | `summary` → money summary | `/alerts`, `/contracts/summary` |
| Contracts (`#/contracts`, `/:no`) | `read` or `add` or `edit≠none` or `import` or `summary` | `add` new; `edit` own/all; parts by `sections`; `import`, `export`, `logins`, `link`, `installments`, `deletePayments`, `block`, `cancelContract`, `assignCollector`, `summary` | `/contracts*`, `/reservations/by-contract/*`, `/reservations/for-contract` |
| Bookings (`#/bookings`, `/requests`, `/discounts`, `/unpaid`, `/rooms`, `/place-requests`) | any of `reserve, payment, bookings, approve, bookingAlerts, approveDiscount, prices` | `reserve` book + my bookings + place requests; `approve`/`bookingAlerts` requests; `payment` unpaid + payments; `bookings` all + cancel; `approveDiscount`; `prices` extras + room size | `/reservations*`, `/rooms*`, `/place-requests/mine`, `/booking-docs/*` |
| Trips (`#/trips`, `/place-requests`) | `schedule` | trips, photos, extras prices per trip (`prices`), place requests | `/schedule*`, `/place-requests*`, `/reservations/extra-prices/trip/*` |
| Trip follow-up (`#/follow-up`) | `schedule` or `tripUpdates` | statuses, messages, tour guides | `/trip-live*` |
| Clients (`#/clients`) | `clients` | link/unlink contracts, new password (`logins`) | `/clients*` |
| Conversations (`#/chat`) | `chat` | answer | `/chat*` |
| Inbox (`#/inbox`) | `inbox` | read | `/messages` |
| Hajj (`#/hajj`) | `hajj` or `payment` or `hajjSeasons` | applications (`hajj`), payments (`payment`), seasons + draw (`hajjSeasons`) | `/hajj*` |
| Reports (`#/reports`) | `reports` | run, print, download | `/reports*` |
| Offers (`#/offers`) | `offers` | add, edit, on/off, delete | `/offers*` |
| Staff (`#/staff`) | Admin or `backups` | employees + access + hours (Admin), backups (`backups`), security log, lists, hotels (Admin) | `/staff*`, `/permissions/options`, `/backups*`, `/audit`, `/lists/*`, `/reservations/hotel-names` |
| Guide (`#/guide`) | everyone | editing per the guide's own rules | `/guide*` |
| Notifications (`#/notifications`) | everyone | what `/alerts` returns for this person | `/alerts`, `/reservations/awaiting` |

## 6. Pages and addresses

One page, `staff/index.html`, with hash routes (same router as the site):
`#/` today (my counters and shortcuts) · `#/contracts` · `#/contracts/:no` (the contract window, so a contract
can be linked and reopened) · `#/bookings` (+ `/requests`, `/unpaid`, `/discounts`, `/rooms`) · `#/trips`
(+ `/:id/follow-up`) · `#/clients` · `#/chat` · `#/inbox` · `#/hajj` · `#/reports` · `#/offers` · `#/staff`
(employees) · `#/settings` (lists, hotels, prices, backups, security log) · `#/notifications` · `#/guide`.
Old hashes (section 5.9 item 29) are mapped on load and on every `hashchange`.

## 7. Architecture

- Build in `frontend/staff-next/` beside the working dashboard; the local server shows it at `/staff-next/`.
  Staff keep using `/staff/` until the switch.
- `staff-next/index.html` loads the shared `../js/i18n.js`, `../css/tokens.css`, `../css/base.css`,
  `../css/components.css`, then `css/staff.css` and `js/main.js` (ES modules).
- Reused modules from `../js/core/`: `api`, `session`, `auth` (logout), `i18n`, `html`, `format`, `lists`,
  `router`; from `../js/ui/`: `icons`, `papers`. New: `js/core/perms.js` (the access checks from 1945-1975, one
  place), `js/ui/table.js` (sortable, paged, selectable table that becomes cards on a phone), `js/ui/dialog.js`
  (contract window and forms: focus trap, Escape, back button), `js/ui/bell.js`.
- One module per section in `js/pages/`. Each mounts, loads its data, and cleans up (timers, listeners) when left.
- Printing: the print and receipt code moves into `js/print/` unchanged in what it prints.
- New texts go into the shared `i18n.js` (`sx.*` keys) in both languages; old keys are reused where they fit.
- Safety: all values escaped by the `html` template; no inline `onclick`; private papers as blobs; nothing about
  clients written to the console or storage.

## 8. Motion (owner: "anything you can make for it animation, make for it")

Rich motion everywhere, using the site's GSAP presets (`frontend/js/motion/motion.js`) plus new staff ones:
- Page changes: View Transitions between sections; the section title and toolbar rise in, the table rows and
  cards arrive in a short stagger.
- Side menu: the chosen section is a tinted row with a red bar (it does not slide, owner's request 2026-12-03);
  counters on menu items pop when they change; pointing at a menu item makes only its icon pop (bigger) until it
  is clicked or the pointer leaves (owner's request 2026-12-03); the menu folds open/closed smoothly; the drawer
  slides on a phone.
- "Today" page: figures count up, progress rings and bars draw, shortcut cards lift on hover.
- Tables: sort and filter changes reorder rows with FLIP (rows slide to their new place), new rows slide in,
  removed rows fold away, a saved row flashes once, selected rows tint in, the multi-select bar slides up.
- The contract window: opens from the row that was clicked (it grows out of it), tabs with a gliding underline,
  tab content slides in the reading direction (mirrored in Arabic), the paid bar fills, status stamps press in.
- Forms: fields with an error shake once and show the message under them; totals tick to the new amount when a
  plan row changes; the save button turns into a check.
- Bell and alerts: the bell rings when something new arrives, the panel drops down, a booking request slides in
  as a card; chat messages rise in, a typing dot while sending.
- Charts in reports and Hajj: bars and lines draw in; the Hajj draw shows names shuffling before the winners
  settle.
- Loading: shimmer placeholders shaped like the real rows, never a blank page.

Rules so it never slows anyone down: nothing blocks a click or typing (animations run on transform/opacity and
can be interrupted), entrances are 150-400 ms, nothing loops while someone reads, big lists animate only the rows
on screen, and `prefers-reduced-motion` turns all movement off.

## 8.1 Rules added after the Codex review (2026-12-02)

1. The contract window is a route-backed dialog: `#/contracts/:no` opens it over the list (or over an empty list on
   a direct load or refresh); closing it, Escape and the browser/Android back all return to `#/contracts` with the
   search, filters, page and scroll kept.
2. Access first: Stage 1 builds `perms.js` and a limited test employee. Every screen and action is mapped to its
   power and API in a table in this file before it is built. The screen shows only what the server sent; nothing
   about clients is kept in memory after logout or an access change (the page reloads on `ff:session`).
3. Serious actions keep today's confirmations, reason fields and audit (cancel contract, block/archive, cancel a
   booking, delete a payment, undo an extension, decline a request, delete a trip/employee/offer). Each is a
   parity item with its confirmation text and whether a reason is required.
4. Errors and double work: every save button is disabled while sending (`busy`); a server error shows next to the
   field or at the top of the window and keeps what was typed; after a save the item reloads from the server, so
   another employee's change is not overwritten silently; a 409/conflict answer asks to reload.
5. Shared code: staff code only adds; the public site's modules are reused through their exported functions, and
   staff-only behaviour lives in `staff-next/js/`. Staff styles are scoped under `.sx`; staff texts use `sx.*` keys.
   Changing a shared module needs the public site's browser tests to pass too.
6. Service worker: the root `sw.js` already covers `/staff-next/` (network first). Its shell list and cache name
   are updated at the switch, the old `staff/` files are removed from it, and a clean update is checked in a
   browser that had the old dashboard and in the phone app build.
7. Motion never moves data someone is looking at: rows reorder only after the person sorts or filters, live
   refreshes (alerts, chat, counters) update in place without reordering, nothing animates while a row is
   selected or a field has focus.
8. Phone widths: each list keeps search, filters (in a sheet), sorting (a menu), paging and multi-select
   (long-press or a select mode, with the bulk bar at the bottom). Checked in the parity walk.
9. Switch inventory: every link to staff screens (notifications in `push.js` and `placeRequests.js`, the hand-off
   in `frontend/js/core/auth.js`, the app build, Nginx, the Express fallback, print pages) is listed and checked;
   the rollback tag restores the old dashboard.

## 9. Quality bar

- Every section in section 5 checked by hand against the old dashboard, in Arabic and English.
- Browser tests (fake records only, `ZZTEST-`/`zz_`): login hand-off, an employee without access sees nothing
  else, contract search and edit, a payment recorded and deleted, a staff booking, approving a client request,
  the access editor. The current staff test keeps passing on the new dashboard.
- Accessibility review (`design:accessibility-review`), the OWASP audit, and a Codex review before the switch.
- Contracts list with 5,000 rows stays smooth (paged by the server as today).

## 10. Alternatives considered

- Restyle the old dashboard only: quick, but keeps the 9,000-line script, the inline handlers and the dead client
  code. Rejected unless the owner prefers speed (section 12).
- One app for site and staff: bigger download for clients and mixes their code with staff code. Rejected; the
  two share modules instead.

## 11. Risks and mitigations

- Missing a rule hidden in the old script → section 5 checklist with line numbers, walked item by item.
- Showing a field the employee may not see → the screen only shows what the server sends, plus `perms.js` checks;
  a test with a limited employee.
- Long build → stages that each end with something staff can try in the preview.
- Real client data in screenshots → fake data or intercepted responses only.

## 12. Owner decisions (2026-12-02)

1. Build all sections in the preview, then switch once.
2. Side menu (drawer on a phone).
3. Motion: as much as possible (section 8), within the "never slows anyone down" rules.
4. Printed contract, receipts and reports: exactly as today.

## 13. Stages

1. Foundation: shell (menu, top bar, bell, language, logout), access (`perms.js`, the screen/power/API table,
   a limited test employee and its browser test), router and old links, the "today" page, tables, route-backed
   dialogs, error and busy handling, motion presets. Staff can log in to the preview.
2. Contracts: search, filters, the contract window with all its tabs, new/edit form, import/export, logins.
3. Bookings: staff booking, requests, rooms, unpaid, payments, discounts, place requests.
4. Trips, follow-up, clients, chat, inbox, Hajj, reports.
5. Admin: offers, employees and access, settings (lists, hotels, prices, backups, security log), guide editing,
   push.
6. Parity walk-through, accessibility, security audit, Codex review, app build, then the switch with a rollback
   tag (only with the owner's go-ahead), and removal of the old dashboard code.
