// The printed trip program (برنامج الرحلة): saved once on the trip, printed from a booking with the flights typed in.
// Fake data only: the seeded ZZTEST trip and contract (removed by the global clean-up).
const { test, expect } = require('@playwright/test');
const { loginAs, run } = require('../support/login');
const db = require('../support/db');

const call = (page, p, o = {}) => page.evaluate(async ([p, o]) => {
  const { api } = await import('/js/core/api.js');
  try { return { ok: true, body: await api(p, o) }; } catch (e) { return { ok: false, status: e.status, error: e.message }; }
}, [p, o]);

test.beforeAll(async () => { await db.connect(); await db.resetBookings(); await db.makeBooking(run().tripId); });
test.afterAll(async () => { await db.resetBookings(); await db.disconnect(); });

test('the program is saved on the trip, kept off the public list, and printed for a booking in Arabic', async ({ page, request }) => {
  const tripId = run().tripId;
  await loginAs(page, db.CS);
  await page.goto('/staff/');
  const bad = await call(page, `/schedule/${tripId}/program`, { method: 'PUT', body: { reps: [{ name: 'x', phone: 'call me' }] } });
  expect(bad.status).toBe(400);
  const saved = await call(page, `/schedule/${tripId}/program`, { method: 'PUT', body: { rules: ['ZZ rule one', ' ', 'ZZ rule two'], reps: [{ name: 'ZZ Rep', phone: '+966 500000000' }], notes: 'ZZ note' } });
  expect(saved.ok, saved.error).toBe(true);
  expect(saved.body.program.rules).toEqual(['ZZ rule one', 'ZZ rule two']);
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
  await page.evaluate(() => { window.print = () => {}; });
  await form.getByRole('button', { name: 'Print', exact: true }).click();
  const sheet = page.locator('#printSheet');
  await expect(sheet).toHaveAttribute('dir', 'rtl');
  await expect(sheet).toContainText('برنامج الرحلة');
  await expect(sheet).toContainText('MS 669');
  await expect(sheet).toContainText('07:30');
  await expect(sheet).toContainText(db.CONTRACT);
  await expect(sheet).toContainText('ZZ rule two');
  await expect(sheet).toContainText('ZZ Rep');
  expect(errs).toEqual([]);
});
