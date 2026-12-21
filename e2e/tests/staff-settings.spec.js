// Staff settings: an employee changes their own details (address optional for staff) and photo; the password
// form checks the rules and the current password. Fake staff account only (zz_e2e_*); the password itself is never
// changed here (the other tests log in with it).
const { test, expect } = require('@playwright/test');
const { loginAs, run } = require('../support/login');
const db = require('../support/db');

test.use({ viewport: { width: 1280, height: 900 } });
// a 2x2 PNG, enough for the photo upload
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAFklEQVR4nGP8z8DwnwEJMDGgAcICAAAWAgL/Ag4W2QAAAABJRU5ErkJggg==', 'base64');

test('an employee updates their details and photo; the password form checks its rules', async ({ page }) => {
  await loginAs(page, db.CS);
  await page.goto('/staff/');
  await page.locator('[data-user-btn]').click();
  await page.getByRole('link', { name: 'Settings' }).click();
  await expect(page).toHaveURL(/\/staff\/#\/settings$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Settings' })).toBeVisible();
  await expect(page.locator('.sx-side-link.is-on')).toHaveCount(0);            // not a menu section: nothing highlighted

  const profile = page.locator('form[data-profile]');
  await expect(page.locator('#sfName')).not.toHaveValue('');                   // filled from the account
  await page.locator('#sfName').fill('ZZ E2E Staff Renamed');
  await page.locator('#sfEmail').fill('zz-e2e-cs@example.com');
  await page.locator('#sfPw').fill(run().passwords[db.CS]); // a new email needs the password
  await page.locator('#sfPhone').fill('01000000000');
  await page.locator('#sfAddr').fill('');                                      // optional for staff
  await profile.getByRole('button', { name: 'Save' }).click();
  await expect(profile.locator('[data-msg]')).toHaveClass(/is-ok/);
  await page.reload();
  await expect(page.locator('#sfName')).toHaveValue('ZZ E2E Staff Renamed');

  const pw = page.locator('form[data-password]');
  await page.locator('#spCur').fill('wrong-Pass1!');
  await page.locator('#spNew').fill('weak');
  await page.locator('#spNew2').fill('weak');
  await pw.locator('button[type="submit"]').click();
  await expect(pw.locator('[data-msg]')).toHaveClass(/is-error/);              // too weak: refused before sending
  await page.locator('#spNew').fill('Zz!new-Pass9'); await page.locator('#spNew2').fill('Zz!new-Pass9');
  await pw.locator('button[type="submit"]').click();
  await expect(pw.locator('[data-msg]')).toContainText(/incorrect/i);          // the server checks the current password
  await expect(page).toHaveURL(/\/staff\/#\/settings$/);                       // a wrong password does not log them out

  const chooser = page.waitForEvent('filechooser');
  await page.locator('[data-photo-pick]').click();
  await (await chooser).setFiles({ name: 'me.png', mimeType: 'image/png', buffer: PNG });
  await expect(page.locator('.sx-settings .sx-photo')).toHaveClass(/has-photo/);
  page.once('dialog', (d) => d.accept());
  await page.locator('[data-photo-remove]').click();
  await expect(page.locator('.sx-settings .sx-photo')).not.toHaveClass(/has-photo/);
});

test('settings: a saved name shows in the top bar at once; a wrong current password marks that box', async ({ page }) => {
  await loginAs(page, db.CS);
  await page.goto('/staff/#/settings');
  const name = page.locator('#sfName');
  await expect(name).not.toHaveValue('');
  const old = await name.inputValue();
  await name.fill(old + ' X');
  await page.locator('[data-profile] button[type="submit"]').click();
  await expect(page.locator('.sx-user-name b')).toHaveText(old + ' X');
  await name.fill(old);
  await page.locator('[data-profile] button[type="submit"]').click();
  await expect(page.locator('.sx-user-name b')).toHaveText(old);
  await page.locator('#spCur').fill('wrong-Password-123');
  await page.locator('#spNew').fill('NewPassw0rd!x');
  await page.locator('#spNew2').fill('NewPassw0rd!x');
  await page.locator('[data-password] button[type="submit"]').click();
  await expect(page.locator('#spCur').locator('xpath=ancestor::div[contains(@class,"field")]')).toHaveClass(/is-error/);
  await expect(page.locator('#spCur')).toBeFocused();
});

test('settings: typing survives a photo change and a language switch; a failed load says so and locks the form', async ({ page }) => {
  await loginAs(page, db.CS);
  await page.goto('/staff/#/settings');
  await expect(page.locator('#sfName')).toBeEnabled();
  await page.locator('#sfPhone').fill('0599999999');
  await page.locator('#spCur').fill('typed-not-saved');
  page.once('dialog', (d) => d.accept());
  await page.locator('[data-photo-remove]').click();                      // remove (even with no photo) redraws the photo
  await expect(page.locator('[data-photo-slot] .sx-photo-box')).toBeVisible();
  await expect(page.locator('#sfPhone')).toHaveValue('0599999999');
  await expect(page.locator('#spCur')).toHaveValue('typed-not-saved');
  await page.locator('[data-lang-btn="ar"]').first().click();
  await expect(page.locator('#sfPhone')).toHaveValue('0599999999');
  await page.locator('[data-lang-btn="en"]').first().click();

  await page.route('**/api/me/profile', (r) => r.request().method() === 'GET' ? r.fulfill({ status: 500, contentType: 'application/json', body: '{"error":"Server error"}' }) : r.continue());
  await page.reload();
  await expect(page.locator('[data-profile] [role="alert"]')).toBeVisible();
  await expect(page.locator('#sfName')).toBeDisabled();
  await expect(page.locator('[data-profile] button[type="submit"]')).toBeDisabled();
});
