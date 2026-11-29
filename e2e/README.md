# Click-through tests (end-to-end)

These tests open the website in Chrome and use it like a person would: log in with the form, click buttons, fill boxes. Then they check the result on screen and in the database.

## What is tested

| Test | What it does |
|---|---|
| Client books a trip | The client logs in, opens "Reserve this trip" on a 9-night trip, and sends the booking request. It then checks: "Booking request sent" appears, the trip is listed under "My reservations", and the server saved one pending booking that took 9 nights from the contract |
| Can't book twice | Booking the same trip on the same contract again shows "already has a booking on this trip", and nothing new is saved |
| Employee edits a contract | The employee logs in, opens Contracts, searches the contract number (the contract opens by itself), presses Edit, changes the remarks, and saves. It then checks: the new remarks show in the window, and the server saved them with the employee's name |
| Client has no staff dashboard | After a client logs in, the staff tabs are not there |

## Test data (fake only)

Before the tests, `global-setup.js` makes:
- a fake client, `zz_e2e_client`;
- a fake employee, `zz_e2e_staff`, who can open and edit contracts;
- a fake contract, `ZZTEST-E2E-1` (18 nights, 2 people);
- a fake trip, "ZZTEST E2E trip" (9 nights, a month from now).

After the tests, `global-teardown.js` deletes all of them, their bookings, and their security log lines.
- The passwords are new for every run. They are kept only in `e2e/.auth/` while the tests run, then deleted, and the folder is never committed.
- The tests refuse to run unless the database is on this computer. They only delete records whose names start with `ZZTEST-E2E-`, `zz_e2e_`, or the trip name. Real contracts are never touched.

## Run them

The server must be able to start (or already be running on port 5000). The tests show the site on port 3100, so your own copy on port 3000 is untouched.

```
cd e2e
npm install          # first time only
npm test             # all tests, about 20 seconds
npm run test:repeat  # each test 3 times (finds flaky tests)
npm run report       # opens the last report in the browser
```

When a test fails, `test-results/` holds a screenshot and a trace (`npx playwright show-trace <file>`).

## Not covered yet

- Uploading passport photos.
- The staff booking window.
- Approving or declining a booking.
- Payments and receipts.
- The Arabic version of these flows.
- The phone app.
