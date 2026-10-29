# Four Ferrets — Travel & Hajj/Umrah Agency Website

A two-part project:

- **`backend/`** — Node.js + Express REST API, backed by MongoDB (via Mongoose). Handles
  login for a single built-in Admin, sign-up + Admin-approved login for Managers, and
  self-service sign-up/login for Clients — plus client contracts, trips, the group
  departure schedule, and contact-form messages.
- **`frontend/`** — Plain HTML/CSS/JS site (no build step needed). Bilingual
  (English/Arabic, with RTL layout), calls the backend over `fetch()`.

---

## 1. Open in VS Code

Unzip this folder and open it in VS Code (`File → Open Folder…`). You'll see the
`backend` and `frontend` folders side by side — they run independently.

Recommended VS Code extension: **Live Server** (by Ritwick Dey), for step 3 below.

---

## 2. Set up the backend

### a. Get a MongoDB connection string

Pick one:

- **MongoDB Atlas (cloud, free tier)** — create a cluster at
  [mongodb.com/atlas](https://www.mongodb.com/atlas), add a database user, allow your
  IP address, then copy the connection string. It looks like:
  `mongodb+srv://<user>:<password>@<cluster>.mongodb.net/fourferrets`
- **Your own MongoDB server** — use whatever connection string you already have,
  e.g. `mongodb://<host>:27017/fourferrets`
- **Local MongoDB** — install MongoDB Community Server and use
  `mongodb://127.0.0.1:27017/fourferrets`

### b. Configure environment variables

```bash
cd backend
cp .env.example .env
```

Open `.env` and fill in:

| Variable | What it is |
|---|---|
| `MONGODB_URI` | Your connection string from step (a) |
| `JWT_SECRET` | A long random string (see command below) — signs login sessions |
| `PORT` | Port the API runs on (default `5000`) |
| `CORS_ORIGIN` | The URL your frontend runs at (e.g. `http://127.0.0.1:5500` for VS Code Live Server) |
| `BOOTSTRAP_ADMIN_USERNAME` / `BOOTSTRAP_ADMIN_PASSWORD` | **The one Admin account.** See below. |
| `BOOTSTRAP_SUPPORT_USERNAME` / `BOOTSTRAP_SUPPORT_PASSWORD` | **A ready-made Customer Service account.** See below. |
| `STAFF_CODE_MANAGER` | Access code required on the sign-up form to request a Manager account |
| `STAFF_CODE_SUPPORT` | Access code required on the sign-up form to request a Customer Service account |

Generate a random `JWT_SECRET`:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

### Your Admin account

There is exactly **one** Admin account, and it cannot be created from the sign-up
form — Admin was intentionally removed as a sign-up option. It's defined entirely
by two environment variables, defaulting to:

```
Username: admin
Password: FourFerrets#2026
```

**Change `BOOTSTRAP_ADMIN_PASSWORD` in your `.env` before putting this online.**
Whatever you set it to is your real Admin password — there's no separate database
record to manage, so changing `.env` and restarting the server is all it takes to
rotate the password.

### Your Customer Service account

The same idea applies to Customer Service: rather than making someone sign up
and wait for Admin approval, `.env` also defines one ready-to-use account:

```
Username: support
Password: FFSupport2026!
```

Change `BOOTSTRAP_SUPPORT_PASSWORD` before going live, the same way as the
Admin one. If you ever want more than one Customer Service agent, additional
people can still sign up normally through the website (choosing "Customer
Service" and entering `STAFF_CODE_SUPPORT`) — those accounts go through the
usual Admin-approval flow in the Staff tab, they just won't be needed for the
very first agent.

Also change `STAFF_CODE_MANAGER` and `STAFF_CODE_SUPPORT` from the sample values before going live.

### c. Install and run

```bash
cd backend
npm install
npm start
```

You should see:

```
MongoDB connected: fourferrets
Four Ferrets API running on http://localhost:5000
```

Leave this terminal running. Visit `http://localhost:5000/api/health` in a browser —
it should return `{"status":"ok", ...}`.

The first time it connects, the backend automatically adds a few sample group
departures (Umrah, Hajj, Bali, Dubai) to the `schedule` collection so the site
isn't empty. Feel free to delete them from the Admin dashboard once you add
your own.

---

## 3. Run the frontend

The frontend is static HTML/CSS/JS — no build step. Two easy options:

**Option A — VS Code Live Server (recommended)**
Right-click `frontend/index.html` in VS Code → **"Open with Live Server."**
It will open at something like `http://127.0.0.1:5500/frontend/`.

**Option B — any static file server**
```bash
cd frontend
npx serve .
```

Whichever port your frontend ends up on, make sure it matches `CORS_ORIGIN`
in `backend/.env` (restart the backend after changing `.env`).

### Point the frontend at your backend

Open `frontend/js/app.js` and check the very first line of real code:

```js
const API_BASE = 'http://localhost:5000/api';
```

- Running the backend locally on the default port → leave as is.
- Deploying the backend elsewhere (Render, Railway, your own server, etc.) →
  change this to that URL, e.g. `https://api.fourferrets.net/api`.

---

## 4. How accounts work

There are four roles, but only three of them can sign up from the website:

| Role | How the account is created | Can log in... |
|---|---|---|
| **Client** | Self-signup from the "Sign Up / Login" screen | Immediately |
| **Manager** | Self-signup + the `STAFF_CODE_MANAGER` access code | **Only after an Admin approves them** |
| **Customer Service** | Self-signup + the `STAFF_CODE_SUPPORT` access code | **Only after an Admin approves them** |
| **Admin** | Not signed up at all — it's the one account in `.env` | Immediately, always |

The sign-up form now also asks for an **address**, alongside name, phone and email.

### Approving a Manager or Customer Service account

1. They sign up with the correct access code. They see a message that their
   account is pending, and cannot log in yet.
2. Log in as **Admin**.
3. Go to the **Staff** tab — pending accounts are listed (with their role
   shown) alongside an **Approve** button. Click it.
4. That account can now log in normally.

Admins can also remove (reject) a Manager or Customer Service account at any
time from the same tab.

### Client ↔ Customer Service chat

- Every client dashboard has a "Chat with Customer Service" box — one
  ongoing conversation per client, no setup needed.
- Customer Service (and Admin, for oversight) gets its own dedicated
  dashboard: a list of every client who has messaged, sorted by most recent
  activity, with a thread view to read and reply.
- Both sides poll for new messages automatically every few seconds while a
  conversation is open — no page refresh needed, though it isn't instant
  (a few seconds of delay is normal; this isn't a full WebSocket/live setup).

---

## 5. Using the site

- **Sign Up / Login** button (top right) opens the auth screen.
- **Clients** see their own Contract, Trips, and the group departure schedule.
- **Managers** (once approved) and the **Admin** get a dashboard to manage every
  client's contract and trips, add/remove group departures, and read contact-form
  messages.
- **Admin only** additionally sees the **Staff** tab described above.
- The **EN / عربي** toggle switches the whole site, including RTL layout.

---

## Project structure

```
four-ferrets-project/
├── backend/
│   ├── config/db.js           MongoDB connection
│   ├── middleware/auth.js     JWT verification + role checks
│   ├── models/                Mongoose schemas (User, Contract, Trip, Schedule, Message)
│   ├── routes/                auth, clients, me, schedule, messages, staff
│   ├── seed/seedSchedule.js   Adds sample departures on first run
│   ├── server.js              App entry point
│   ├── package.json
│   └── .env.example
└── frontend/
    ├── index.html
    ├── css/style.css
    ├── js/i18n.js             All EN/AR text + content data in one place
    ├── js/app.js              API calls + page logic
    └── assets/logo.webp
```

## API reference (quick)

| Method | Path | Auth | Purpose |
|---|---|---|---|
| POST | `/api/auth/signup` | — | Create a Client, Manager, or Customer Service account (staff roles need `staffCode`, stay pending) |
| POST | `/api/auth/login` | — | Log in (fails for an unapproved Manager/Customer Service account) |
| GET | `/api/me/contract` | Client | My own contract |
| GET | `/api/me/trips` | Client | My own trips |
| POST | `/api/me/reservations` | Client | Request a seat on a group departure (stays pending until staff confirms) |
| GET | `/api/me/reservations` | Client | My own reservation requests |
| GET | `/api/me/chat` | Client | My chat history with Customer Service |
| POST | `/api/me/chat` | Client | Send a message to Customer Service |
| GET | `/api/clients` | Manager/Admin | List all clients |
| GET | `/api/clients/:username` | Manager/Admin | One client + contract + trips |
| PUT | `/api/clients/:username/contract` | Manager/Admin | Create/update a contract |
| POST | `/api/clients/:username/trips` | Manager/Admin | Add a trip |
| DELETE | `/api/clients/:username/trips/:tripId` | Manager/Admin | Remove a trip |
| GET | `/api/reservations` | Manager/Admin | List all client reservation requests |
| PATCH | `/api/reservations/:id/confirm` | Manager/Admin | Approve a reservation (creates the real trip) |
| PATCH | `/api/reservations/:id/reject` | Manager/Admin | Decline a reservation (releases the seat) |
| GET | `/api/schedule` | — | Public group departure list |
| POST | `/api/schedule` | Manager/Admin | Add a departure |
| PUT | `/api/schedule/:id` | Manager/Admin | Edit a departure |
| DELETE | `/api/schedule/:id` | Manager/Admin | Remove a departure |
| POST | `/api/messages` | — | Submit the contact form |
| GET | `/api/messages` | Manager/Admin | Read contact messages |
| GET | `/api/chat` | Customer Service/Admin | List every client conversation, most recent first |
| GET | `/api/chat/:username` | Customer Service/Admin | Full chat thread with one client |
| POST | `/api/chat/:username` | Customer Service/Admin | Reply to a client |
| GET | `/api/staff` | Admin | List Manager/Customer Service accounts (pending + approved) |
| PATCH | `/api/staff/:username/approve` | Admin | Approve a pending Manager/Customer Service account |
| DELETE | `/api/staff/:username` | Admin | Remove a Manager/Customer Service account |

## Notes on the company info already in the site

The About/Locations content reflects publicly available details for Four
Ferrets Travel (founded 2011, Nasr City HQ, Ministry of Tourism license
2283/2011, branches in Heliopolis, Mohandessin, and Alexandria). Please
double-check and correct anything in `frontend/js/i18n.js` — search for
`LOCATIONS`, `ABOUT_LIST`, and the `about.*` / `contact.*` keys.
