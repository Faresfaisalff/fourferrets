// The staff dashboard, Stage 2: contracts. The fake employee may read and edit every contract (so the server
// shows every part) but has no powers (no cancelling, no new contracts, no tools). Fake records only (ZZTEST-E2E-*, zz_e2e_*).
const { test, expect } = require('@playwright/test');
const db = require('../support/db');
const { loginAs } = require('../support/login');

test.afterAll(async () => { await db.disconnect(); });
const errorsOf = (page) => { const errs = []; page.on('pageerror', (e) => errs.push(e.message)); return errs; };
const win = (page) => page.getByRole('dialog');

test('search by contract no. opens the window; only the parts this employee may see; Escape goes back to the kept search', async ({ page }) => {
  const errs = errorsOf(page);
  await loginAs(page, db.STAFF);
  await page.goto('/staff/#/contracts');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Contracts');
  await expect(page.getByRole('button', { name: /New contract/ })).toHaveCount(0);     // no "add" access
  await page.getByRole('searchbox').fill(db.CONTRACT);
  await expect(page.locator('.sx-table tbody tr')).toHaveCount(1);
  await page.waitForTimeout(800);
  await expect(page).toHaveURL(/#\/contracts$/);                                       // typing only lists it
  await page.getByRole('searchbox').press('Enter');
  await expect(page).toHaveURL(new RegExp('#/contracts/' + db.CONTRACT + '$'));         // Enter opens it
  await expect(win(page)).toContainText('ZZ E2E Client');
  const tabs = win(page).getByRole('tab');
  await expect(tabs.filter({ hasText: 'Cancellation' })).toHaveCount(0);               // no cancel power, not cancelled
  await win(page).getByRole('tab', { name: 'Client' }).click();
  await expect(win(page).getByRole('tabpanel')).toContainText('01000000000');          // the parts the server sent
  await expect(win(page).getByRole('link', { name: 'WhatsApp' })).toHaveAttribute('href', /^https:\/\/wa\.me\/201000000000\?text=/);
  // arrow keys move between tabs
  await page.keyboard.press('ArrowRight');
  await expect(win(page).getByRole('tab', { selected: true })).not.toHaveText('Client');
  await page.keyboard.press('Escape');
  await expect(win(page)).toHaveCount(0);
  await expect(page).toHaveURL(/#\/contracts$/);
  await expect(page.getByRole('searchbox')).toHaveValue(db.CONTRACT);                  // the search is kept
  await expect(page.locator('.sx-table tbody tr')).toHaveCount(1);
  expect(errs).toEqual([]);
});

test('quick edit saves the remarks (with who changed it); comments can be added and removed', async ({ page }) => {
  await loginAs(page, db.STAFF);
  await page.goto('/staff/#/contracts/' + db.CONTRACT);                          // a direct link opens the window
  await expect(win(page)).toContainText('ZZ E2E Client');
  await win(page).getByRole('button', { name: 'Edit', exact: true }).click();
  const note = `Checked by the new dashboard test ${Date.now()}`;
  await win(page).getByLabel('Remarks').fill(note);
  await win(page).getByRole('button', { name: 'Save changes' }).click();
  await expect(win(page).getByRole('button', { name: 'Edit', exact: true })).toBeVisible();
  await expect.poll(async () => (await db.contractNow()).remarks).toBe(note);
  expect((await db.contractNow()).updatedBy).toBe(db.STAFF);

  await win(page).getByRole('tab', { name: /Comments/ }).click();
  const text = `ZZTEST comment ${Date.now()}`;
  await win(page).getByPlaceholder(/comment/i).fill(text);
  const sent = page.waitForRequest((r) => r.url().includes('/comments') && r.method() === 'POST');
  await win(page).getByRole('button', { name: /Add/ }).click();
  expect((await sent).headers()['x-ff-request']).toBe('1');
  await expect(win(page).getByRole('tabpanel')).toContainText(text);
  await win(page).getByRole('button', { name: 'Remove' }).first().click();
  await page.getByRole('dialog').last().getByRole('button', { name: 'Remove' }).click();   // "are you sure?"
  await expect(win(page).first().getByRole('tabpanel')).not.toContainText(text);
  // the × closes it; a direct link replaces the address with the list's
  await win(page).getByRole('button', { name: 'Close' }).first().click();
  await expect(page).toHaveURL(/#\/contracts$/);
});

test('phone width: the list shows cards and the window opens full width', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await loginAs(page, db.STAFF);
  await page.goto('/staff/#/contracts');
  await page.getByRole('searchbox').fill('ZZTEST');
  await page.getByRole('searchbox').press('Enter');
  await expect(win(page)).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
