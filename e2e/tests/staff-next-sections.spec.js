// The new staff dashboard, Stage 4: trips, trip follow-up, clients, conversations, inbox, Hajj, reports.
// Only fake records are changed (the "ZZTEST E2E trip", the zz_e2e_* client); the other pages are opened and read.
const { test, expect } = require('@playwright/test');
const db = require('../support/db');
const { loginAs } = require('../support/login');

test.afterAll(async () => { await db.disconnect(); });
const errorsOf = (page) => { const errs = []; page.on('pageerror', (e) => errs.push(e.message)); return errs; };

test('trips: the fake trip is edited in its window (trip no. saved, return date worked out from the length)', async ({ page }) => {
  const errs = errorsOf(page);
  await loginAs(page, db.CS);
  await page.goto('/staff-next/#/trips');
  const card = page.locator('.tr-card', { hasText: db.TRIP });
  await card.getByRole('button', { name: 'Edit' }).click();
  const win = page.getByRole('dialog');
  await win.getByLabel('Trip length').selectOption('9');
  await expect(win.getByLabel('Return date')).not.toHaveValue('');
  const no = 'ZZ' + Date.now().toString().slice(-5);
  await win.getByLabel('Trip no.').fill(no);
  await win.getByRole('button', { name: /Save/ }).click();
  await expect(page.locator('.tr-card', { hasText: db.TRIP })).toContainText('#' + no);
  expect(errs).toEqual([]);
});

test('clients: the fake client opens; without the "link" power no contracts are shown (the server leaves them out)', async ({ page }) => {
  const errs = errorsOf(page);
  await loginAs(page, db.CS);
  await page.goto('/staff-next/#/clients');
  await page.getByRole('searchbox').fill('zz_e2e_client');
  await page.getByRole('listitem').filter({ hasText: 'ZZ E2E Client' }).click();
  await expect(page).toHaveURL(/#\/clients\/zz_e2e_client$/);
  await expect(page.locator('.cl-card')).toContainText('ZZ E2E Client');
  await expect(page.locator('.cl-card')).not.toContainText(db.CONTRACT);
  await expect(page.getByRole('button', { name: 'Link' })).toHaveCount(0);
  expect(errs).toEqual([]);
});

test('follow-up, conversations, inbox, Hajj and reports open without errors', async ({ page }) => {
  const errs = errorsOf(page);
  await loginAs(page, db.CS);
  for (const [path, h1] of [['follow-up', /follow-up/i], ['chat', 'Conversations'], ['inbox', 'Inbox'], ['hajj', 'Hajj'], ['reports', 'Reports']]) {
    await page.goto('/staff-next/#/' + path);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(h1);
    await expect(page.getByText('You don\'t have access to this section')).toHaveCount(0);
  }
  await expect(page.locator('.rp-pick').first()).toBeVisible();       // the report list loaded
  expect(errs).toEqual([]);
});
