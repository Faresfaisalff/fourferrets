// Extra working time: owners and managers give it; a manager only to the employees of their own department.
// Fake staff accounts only (zz_e2e_*). Their level, department and hours are put back afterwards.
const path = require('path');
const { test, expect } = require('@playwright/test');
const { loginAs, run } = require('../support/login');
const db = require('../support/db');

const API = 'http://localhost:5000/api';
const H = { 'x-ff-request': '1' };
const { cairoNow } = require(path.join(__dirname, '..', '..', 'backend', 'lib', 'workHours'));
const User = () => require(path.join(__dirname, '..', '..', 'backend', 'models', 'User'));

test.use({ viewport: { width: 1280, height: 900 } });

test.beforeAll(async () => {
  await db.connect();
  const notToday = [(cairoNow().day + 3) % 7];                      // working hours on another day only: off now
  await User().updateOne({ username: db.CS }, { $set: { level: 'manager', department: 'cs' } });
  await User().updateOne({ username: db.STAFF }, { $set: { workHours: { from: '00:00', to: '23:59', days: notToday } }, $unset: { extraUntil: 1 } });
  await User().updateOne({ username: db.NOACCESS }, { $set: { level: 'employee', department: 'sales' } });
});
test.afterAll(async () => {
  await User().updateOne({ username: db.CS }, { $unset: { level: 1, department: 1 } });
  await User().updateOne({ username: db.STAFF }, { $unset: { workHours: 1, extraUntil: 1 } });
  await User().updateOne({ username: db.NOACCESS }, { $unset: { level: 1, department: 1 } });
});

const staffLogin = (request) => request.post(`${API}/auth/login`, { headers: H, data: { username: db.STAFF, password: run().passwords[db.STAFF] } });

test('a manager gives extra time only to their own employees, and it lets them log in', async ({ page, request }) => {
  expect((await staffLogin(request)).status()).toBe(403);           // outside their hours

  await loginAs(page, db.CS);                                        // manager, Customer Service
  const team = await (await page.request.get(`${API}/staff/team`)).json();
  const names = team.map((m) => m.username);
  expect(names).toContain(db.STAFF);                                 // CS employee
  expect(names).not.toContain(db.NOACCESS);                          // Sales: not theirs
  expect(names).not.toContain(db.CS);                                // not themselves
  expect((await page.request.put(`${API}/staff/team/${db.NOACCESS}/extra`, { headers: H, data: { hours: 2 } })).status()).toBe(403);
  expect((await page.request.put(`${API}/staff/team/${db.STAFF}/extra`, { headers: H, data: { hours: 99 } })).status()).toBe(400);

  // The Settings card gives the extra time.
  await page.goto('/staff/#/settings');
  const row = page.locator(`form[data-extra="${db.STAFF}"]`);
  await row.getByLabel('Extra hours').selectOption('2');
  await row.getByRole('button', { name: 'Give extra time' }).click();
  await expect(page.locator(`form[data-extra="${db.STAFF}"]`)).toContainText('Extra time until');
  expect((await staffLogin(request)).status()).toBe(200);            // can work now
  const forAdmin = await db.connect().then(() => User().findOne({ username: db.STAFF }).select('extraUntil').lean());
  expect(forAdmin.extraUntil > new Date()).toBe(true);               // saved (the Admin's Staff list shows it)

  await page.locator(`form[data-extra="${db.STAFF}"]`).getByRole('button', { name: 'End extra time' }).click();
  await expect(page.locator(`form[data-extra="${db.STAFF}"]`)).not.toContainText('Extra time until');
  expect((await staffLogin(request)).status()).toBe(403);
});

test('an employee cannot give extra time', async ({ page }) => {
  await User().updateOne({ username: db.STAFF }, { $unset: { workHours: 1 } });   // so they can log in
  await loginAs(page, db.STAFF);
  expect((await page.request.get(`${API}/staff/team`)).status()).toBe(403);
  expect((await page.request.put(`${API}/staff/team/${db.NOACCESS}/extra`, { headers: H, data: { hours: 1 } })).status()).toBe(403);
  await page.goto('/staff/#/settings');
  await expect(page.locator('form[data-profile]')).toBeVisible();
  await expect(page.locator('[data-team]')).toHaveCount(0);
});
