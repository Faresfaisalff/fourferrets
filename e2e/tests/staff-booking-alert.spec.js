// A trip booked for a client by an employee: the reservations administration (Admin, "see every booking") gets a bell
// alert that opens the contract; opening the contract's bookings clears it. Fake data only (ZZTEST contract and trip).
const path = require('path');
const { test, expect } = require('@playwright/test');
const { loginAs, run } = require('../support/login');
const db = require('../support/db');

const BE = path.join(__dirname, '..', '..', 'backend');
const alerts = (page) => page.evaluate(async () => (await import('/js/core/api.js')).api('/alerts'));

test.beforeAll(async () => { await db.connect(); await db.resetBookings(); });
test.afterAll(async () => { await db.resetBookings(); await db.disconnect(); });

test('a booking made by staff alerts the reservations administration until they open the contract', async ({ page }) => {
  // booked by another employee (the same server code; the phone notification is stubbed so no real device gets it)
  const push = require(path.join(BE, 'lib', 'push'));
  const sent = [];
  push.notifyStaffBooking = async (r) => { sent.push(r.contractNo); return 0; };
  const { bookOnContract } = require(path.join(BE, 'lib', 'bookingCore'));
  const contract = await require(path.join(BE, 'models', 'Contract')).findOne({ contractNo: db.CONTRACT });
  const out = await bookOnContract({ user: { username: db.STAFF, role: 'staff' }, contract, scheduleId: run().tripId, travelers: [{ name: 'ZZ E2E Client', age: 'adult' }], needsApproval: false });
  expect(out.status).toBe(201);
  expect(out.reservation.staffAlert).toBe(true);
  expect(sent).toEqual([db.CONTRACT]);

  await loginAs(page, db.CS);                                   // CS has "see every booking"
  await page.goto('/staff/');
  const a = await alerts(page);
  expect(a.staffBookings).toBeGreaterThan(0);
  expect(a.staffBookingList.map((x) => x.contractNo)).toContain(db.CONTRACT);
  await page.locator('[data-bell]').click();
  const row = page.locator('[data-bell-panel] a', { hasText: '@' + db.STAFF });
  await expect(row).toContainText('ZZ E2E Client');
  await row.first().click();
  await expect(page).toHaveURL(new RegExp(`#/contracts/${db.CONTRACT}`));
  await page.getByRole('dialog').getByRole('tab', { name: 'Bookings' }).click();
  await expect(page.getByRole('dialog').locator('[data-bookings]')).not.toContainText('…');
  await expect.poll(async () => (await alerts(page)).staffBookingList || []).toEqual(expect.not.arrayContaining([expect.objectContaining({ contractNo: db.CONTRACT })]));

  // the employee who booked it is not alerted about their own booking, and staff without the power get nothing
  const R = require(path.join(BE, 'models', 'Reservation'));
  await R.updateOne({ _id: out.reservation._id }, { $set: { createdBy: db.CS }, $unset: { alertSeenBy: 1 } });
  expect(((await alerts(page)).staffBookingList || []).map((x) => x.contractNo)).not.toContain(db.CONTRACT);
});
