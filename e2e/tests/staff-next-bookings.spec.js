// The new staff dashboard, Stage 3: bookings. A fake Customer Service employee (books, approves, payments, every
// booking) on the fake contract and trip. Fake records only (ZZTEST-E2E-*, zz_e2e_*, "ZZTEST E2E trip").
const { test, expect } = require('@playwright/test');
const db = require('../support/db');
const { loginAs, run } = require('../support/login');

test.beforeEach(async () => { await db.resetBookings(); });
test.afterAll(async () => { await db.disconnect(); });
const errorsOf = (page) => { const errs = []; page.on('pageerror', (e) => errs.push(e.message)); return errs; };

test('the section shows only the tabs this employee may use; a client request is approved from the Requests tab', async ({ page }) => {
  const errs = errorsOf(page);
  await db.makeBooking(run().tripId);                      // a client asked for a seat: waiting for approval
  await loginAs(page, db.CS);
  await page.goto('/staff-next/#/bookings');
  await expect(page).toHaveURL(/#\/bookings\/requests$/);   // the first tab this employee has
  const tabs = page.getByRole('navigation', { name: 'Reservations' }).getByRole('link');
  await expect(tabs).toHaveCount(5);                        // requests, mine, rooms, unpaid, all (no discounts, no prices)
  await expect(tabs.filter({ hasText: /prices/i })).toHaveCount(0);           // no "prices" power
  await expect(tabs.filter({ hasText: /Discount/i })).toHaveCount(0);         // no "approve discounts" power
  const card = page.locator('.bk-card', { hasText: db.TRIP });
  await expect(card).toContainText('ZZ E2E Client');
  await card.getByRole('button', { name: 'Approve' }).click();
  await expect.poll(async () => (await db.bookingsNow())[0].status).toBe('confirmed');
  await expect(page.locator('.bk-card', { hasText: db.TRIP })).toHaveCount(0);
  expect(errs).toEqual([]);
});

test('book a trip for a client from the contract: travellers, trip, saved on the contract (with who booked)', async ({ page }) => {
  const errs = errorsOf(page);
  await loginAs(page, db.CS);
  await page.goto('/staff-next/#/contracts/' + db.CONTRACT);
  await page.getByRole('dialog').getByRole('link', { name: 'Book a trip' }).first().click();
  await expect(page).toHaveURL(new RegExp('#/bookings/new\\?contract=' + db.CONTRACT));
  await expect(page.locator('.bk-chosen')).toContainText('ZZ E2E Client');
  await expect(page.locator('[data-row]')).toHaveCount(2);               // the contract covers two people
  await expect(page.locator('[data-row="0"] [data-name]')).toHaveValue('ZZ E2E Client');
  await page.locator('[data-row="1"] [data-name]').fill('ZZ E2E Companion');
  const submit = page.getByRole('button', { name: /Book|Confirm/ }).last();
  await expect(submit).toBeDisabled();                                  // no trip yet
  await page.locator('.bk-trip', { hasText: db.TRIP }).click();
  await expect(submit).toBeEnabled();
  await submit.click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText(/booked|Booking/i);
  const b = await db.bookingsNow();
  expect(b).toHaveLength(1);
  expect(b[0].travelers.map((x) => x.name)).toEqual(['ZZ E2E Client', 'ZZ E2E Companion']);
  expect(b[0].createdBy).toBe(db.CS);
  expect(errs).toEqual([]);
});

test('the contract window lists the booking; names are fixed there; All bookings cancels it with a reason', async ({ page }) => {
  await db.makeBooking(run().tripId);
  await loginAs(page, db.CS);
  await page.goto('/staff-next/#/contracts/' + db.CONTRACT);
  const win = page.getByRole('dialog');
  await win.getByRole('tab', { name: 'Bookings' }).click();
  const bk = win.locator('.cw-booking', { hasText: db.TRIP });
  await expect(bk).toBeVisible();
  await bk.getByRole('button', { name: /names/i }).click();
  await bk.getByLabel(/Traveller 1|traveller 1|1/).first().fill('ZZ E2E Client Renamed');
  await bk.getByRole('button', { name: /Save/ }).click();
  await expect.poll(async () => (await db.bookingsNow())[0].travelers[0].name).toBe('ZZ E2E Client Renamed');
  await page.keyboard.press('Escape');

  await page.goto('/staff-next/#/bookings/all');
  const card = page.locator('.bk-card', { hasText: db.TRIP });
  await card.getByRole('button', { name: /Cancel/ }).click();
  const ask = page.getByRole('dialog');
  await ask.getByRole('textbox').fill('ZZTEST: client asked to cancel');
  await ask.getByRole('button', { name: /Cancel/ }).last().click();
  await expect.poll(async () => (await db.bookingsNow())[0].status).toBe('rejected');
});

test('rooms of a trip open for the trip; phone width has no sideways scrolling', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await loginAs(page, db.CS);
  await page.goto('/staff-next/#/bookings/rooms');
  await expect(page.getByLabel('Trip')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
