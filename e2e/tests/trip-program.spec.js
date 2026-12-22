// The printed trip program (برنامج الرحلة): saved once on the trip, printed from a booking with the flights typed in.
// Fake data only: the seeded ZZTEST trip and contract (removed by the global clean-up).
const { test, expect } = require('@playwright/test');
const { loginAs, run } = require('../support/login');
const db = require('../support/db');

const call = (page, p, o = {}) => page.evaluate(async ([p, o]) => {
  const { api } = await import('/js/core/api.js');
  try { return { ok: true, body: await api(p, o) }; } catch (e) { return { ok: false, status: e.status, error: e.message }; }
}, [p, o]);

const path = require('path');
const Reservation = () => require(path.join(__dirname, '..', '..', 'backend', 'models', 'Reservation'));
test.beforeAll(async () => {
  await db.connect(); await db.resetBookings(); await db.makeBooking(run().tripId);
  await Reservation().updateOne({ contractNo: db.CONTRACT }, { $set: { hotelNames: { makkah: ['ZZ Makkah Hotel'], madinah: ['ZZ Madinah Hotel'] } } }); // hotels typed on the reservation
});
test.afterAll(async () => { await db.resetBookings(); await db.disconnect(); });

test('the program is saved on the trip, kept off the public list, and printed for a booking in Arabic', async ({ page, request }) => {
  const tripId = run().tripId;
  await loginAs(page, db.CS);
  await page.goto('/staff/');
  const bad = await call(page, `/schedule/${tripId}/program`, { method: 'PUT', body: { reps: [{ name: 'x', phone: 'call me' }] } });
  expect(bad.status).toBe(400);
  const saved = await call(page, `/schedule/${tripId}/program`, { method: 'PUT', body: { rules: ['ZZ rule one', ' ', 'ZZ rule two', 'برجاء التواجد بمطار القاهرة الصالة (      ) قبل السفر بأربع ساعات'], reps: [{ name: 'ZZ Rep', phone: '+966 500000000' }], notes: 'ZZ note' } });
  expect(saved.ok, saved.error).toBe(true);
  expect(saved.body.program.rules.slice(0, 2)).toEqual(['ZZ rule one', 'ZZ rule two']);
  for (const t of await (await request.get('http://localhost:5000/api/schedule')).json()) expect(t).not.toHaveProperty('program');

  const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  await page.evaluate(() => { window.print = () => {}; });
  await page.goto(`/staff/#/contracts/${db.CONTRACT}`);
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('tab', { name: 'Bookings' }).click();
  await dialog.getByRole('button', { name: 'Print program' }).first().click();
  const form = page.getByRole('dialog', { name: 'Print program' });
  await form.getByLabel('Flight no.').first().fill('MS 669');
  await form.getByLabel('Time').first().fill('07:30');
  await expect(form.getByLabel('Hotel').first()).toHaveValue('ZZ Makkah Hotel');          // from the reservation
  await expect(form.getByLabel('Hotel').nth(1)).toHaveValue('ZZ Madinah Hotel');
  await form.getByLabel('Check-in').first().fill('2027-01-16');
  await form.getByLabel('Nights').first().fill('5');
  await form.getByLabel('Airline').fill('ZZ Airline');
  await form.getByLabel('Cairo airport hall').fill('3');
  await expect(form.getByLabel('Customer service 1: name')).toHaveValue('ZZ Rep');          // from the trip's program
  await form.getByLabel('Customer service 1: phone').fill('0500 111 222');
  await page.evaluate(() => { window.print = () => {}; });
  await form.getByRole('button', { name: 'Print', exact: true }).click();
  const sheet = page.locator('#printSheet');
  await expect(sheet).toHaveAttribute('dir', 'rtl');
  await expect(sheet).toContainText('برنامج الرحلة');
  await expect(sheet).toContainText('MS 669');
  await expect(sheet).toContainText('07:30');
  await expect(sheet).toContainText('ZZ Makkah Hotel');
  await expect(sheet).toContainText('ZZ Madinah Hotel');
  await expect(sheet).toContainText('21/01/2027');                                          // 16/01 + 5 nights
  await expect(sheet.locator('.tp-rows tr').nth(2)).toContainText('21/01/2027');            // Madinah starts when Makkah ends
  // no Madinah nights: its last day is the return day (the test trip ends 39 days after the run day)
  const tripEnd = (await require(path.join(__dirname, '..', '..', 'backend', 'models', 'Schedule')).findById(tripId).lean()).end;
  await expect(sheet.locator('.tp-rows tr').nth(2)).toContainText(tripEnd.split('-').reverse().join('/'));
  await expect(sheet).not.toContainText('عدد الليالي');                                  // nights only give the end date
  await expect(sheet).toContainText('ZZ Airline');
  await expect(sheet).toContainText('الصالة ( 3 ) قبل السفر');
  await expect(sheet).toContainText('0500 111 222');
  await expect(sheet).toContainText(db.CONTRACT);
  await expect(sheet).toContainText('ZZ rule two');
  await expect(sheet).toContainText('ZZ Rep');
  // a trip whose own lines have no hall line: the line is added with the hall typed
  expect((await call(page, `/schedule/${tripId}/program`, { method: 'PUT', body: { rules: ['ZZ only rule'] } })).ok).toBe(true);
  await page.goto('/staff/');
  await page.goto(`/staff/#/contracts/${db.CONTRACT}`);
  await page.getByRole('dialog').getByRole('tab', { name: 'Bookings' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Print program' }).first().click();
  const again = page.getByRole('dialog', { name: 'Print program' });
  await again.getByLabel('Flight no.').first().fill('MS 1');
  await again.getByLabel('Cairo airport hall').fill('2');
  await page.evaluate(() => { window.print = () => {}; });
  await again.getByRole('button', { name: 'Print', exact: true }).click();
  await expect(sheet).toContainText('ZZ only rule');
  await expect(sheet).toContainText('الصالة ( 2 ) قبل السفر');
  // Trip follow-up: one line per client with the latest program; the earlier print is kept under it
  await page.goto('/staff/#/follow-up');
  await page.locator('[data-tl-trip]').selectOption(tripId);
  const list = page.locator('[data-tp-list]');
  const item = list.locator(':scope > ul > .tl-item');
  await expect(item).toHaveCount(1);
  await expect(item).toContainText(db.CONTRACT);
  await expect(item.locator('.cw-meta')).toContainText('MS 1');                       // the latest print
  await item.locator('summary').click();                                              // "1 earlier version"
  await item.locator('.tp-earlier').getByRole('button', { name: 'Open' }).click();
  const view = page.getByRole('dialog').locator('.tp-view');
  await expect(view).toContainText('MS 669');
  await expect(view).toContainText('ZZ Makkah Hotel');
  await expect(view).toContainText('الصالة ( 3 ) قبل السفر');
  await expect(view).toContainText('ZZ E2E Client');
  await page.evaluate(() => { window.print = () => {}; });
  await page.getByRole('dialog').getByRole('button', { name: 'Print again' }).click();
  await expect(sheet).toContainText('MS 669');
  await page.keyboard.press('Escape');
  // the Archive edits it: the window starts as the latest print, and the new print becomes the latest
  await item.getByRole('button', { name: 'Edit' }).click();
  const edit = page.getByRole('dialog', { name: 'Edit trip program' });
  await expect(edit.getByLabel('Flight no.').first()).toHaveValue('MS 1');
  await expect(edit.getByLabel('Cairo airport hall')).toHaveValue('2');
  await expect(edit.getByLabel('Hotel').first()).toHaveValue('ZZ Makkah Hotel');
  await edit.getByLabel('Flight no.').first().fill('MS 777');
  await page.evaluate(() => { window.print = () => {}; });
  await edit.getByRole('button', { name: 'Print', exact: true }).click();
  await expect(sheet).toContainText('MS 777');
  await expect(sheet).toContainText('الصالة ( 2 ) قبل السفر');
  await expect(sheet).toContainText('ZZ only rule');
  await expect(item.locator('.cw-meta')).toContainText('MS 777');
  await expect(item.locator('summary')).toContainText('2');
  // the paper fits on one A4 page: saved with no lines of its own, the trip prints the company's six standard lines
  expect((await call(page, `/schedule/${tripId}/program`, { method: 'PUT', body: { reps: [{ name: 'ZZ Rep', phone: '0500 111 222' }, { name: 'ZZ Rep Two', phone: '0500 333 444' }], notes: 'ZZ note' } })).ok).toBe(true);
  await page.goto(`/staff/#/contracts/${db.CONTRACT}`);
  await page.getByRole('dialog').getByRole('tab', { name: 'Bookings' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Print program' }).first().click();
  const third = page.getByRole('dialog', { name: 'Print program' });
  await third.getByLabel('Flight no.').first().fill('MS 669');
  await third.getByLabel('Cairo airport hall').fill('3');
  await page.evaluate(() => { window.print = () => {}; });
  await third.getByRole('button', { name: 'Print', exact: true }).click();
  await expect(sheet).toContainText('يجب استخراج تصريح سفر');
  await page.evaluate(() => document.body.classList.add('is-printing'));
  const pdf = (await page.pdf({ format: 'A4' })).toString('latin1');
  await page.evaluate(() => document.body.classList.remove('is-printing'));
  expect((pdf.match(/\/Type\s*\/Page[^s]/g) || []).length).toBe(1);
  expect(errs).toEqual([]);
});

test('staff who only post trip updates do not get the printed programs (client names)', async ({ page }) => {
  test.setTimeout(90000);
  await db.setAccess(db.NOACCESS, { tripUpdates: true });
  await page.waitForTimeout(16000);                                            // the server re-reads access every 15 s
  await loginAs(page, db.NOACCESS);
  await page.goto('/staff/');
  const d = await call(page, '/trip-live/' + run().tripId);
  expect(d.ok, d.error).toBe(true);
  expect(d.body).not.toHaveProperty('programs');
  const r = await Reservation().findOne({ contractNo: db.CONTRACT }).select('_id').lean();
  expect((await call(page, `/reservations/${r._id}/programs`, { method: 'POST', body: { data: { go: { no: 'X' } } } })).status).toBe(404); // nor edit them
  await page.goto('/staff/#/follow-up');
  await page.locator('[data-tl-trip]').selectOption(run().tripId);
  await expect(page.locator('[data-tl-form]')).toBeVisible();                     // sending updates still works for them
  await expect(page.locator('[data-tp-list]')).toHaveCount(0);
  await db.setAccess(db.NOACCESS, {});
});

test('a cancelled booking keeps no printed program', async ({ page }) => {
  await loginAs(page, db.CS);
  await page.goto('/staff/');
  await Reservation().updateOne({ contractNo: db.CONTRACT }, { $set: { status: 'rejected' } });
  const r = await Reservation().findOne({ contractNo: db.CONTRACT }).select('_id').lean();
  const kept = await call(page, `/reservations/${r._id}/programs`, { method: 'POST', body: { data: { go: { no: 'X' } } } });
  expect(kept.status).toBe(409);
});
