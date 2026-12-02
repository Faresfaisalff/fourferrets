// Flow 2: an employee logs in, finds a contract, opens it and changes its remarks.
const { test, expect } = require('@playwright/test');
const db = require('../support/db');
const { loginAs } = require('../support/login');

test.afterAll(async () => { await db.disconnect(); });

test('employee finds a contract, edits its remarks and the change is saved', async ({ page }) => {
  await loginAs(page, db.STAFF);
  await expect(page).toHaveURL(/\/staff\/$/);

  // Dashboard → Contracts (only the tabs this employee may use are shown).
  await page.getByRole('navigation', { name: 'Dashboard sections' }).getByRole('button', { name: 'Contracts' }).click();
  await page.getByRole('searchbox').fill(db.CONTRACT);
  // An exact contract number opens that contract straight away (and it is listed in the table).
  await expect(page.locator('.ct-table tbody tr', { hasText: db.CONTRACT })).toHaveCount(1);

  // The contract window; "Edit" opens the short edit form.
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText(db.CONTRACT);
  await dialog.getByRole('button', { name: 'Edit', exact: true }).click();
  const note = `Checked by the E2E test ${Date.now()}`;
  await dialog.getByLabel('Remarks').fill(note);
  await dialog.getByRole('button', { name: 'Save changes' }).click();

  // The window shows the new remarks, and the server saved them (with who changed it).
  await expect(dialog).toContainText(note);
  await expect.poll(async () => (await db.contractNow()).remarks).toBe(note);
  expect((await db.contractNow()).updatedBy).toBe(db.STAFF);
});

test('a client never sees the staff dashboard', async ({ page }) => {
  // The test client is not staff: the staff address sends them back to their own account.
  await loginAs(page, db.CLIENT);
  await page.goto('/staff/');
  await expect(page).toHaveURL(/\/#\/account$/);
  await expect(page.getByRole('navigation', { name: 'Dashboard sections' })).toHaveCount(0);
});
