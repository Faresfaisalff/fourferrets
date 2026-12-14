// The account button in the site's header (logged in): it opens a side panel with the person (photo or initials,
// name, @username, Log out beside them), their dashboard and settings; the page behind is blurred. Fake accounts only.
const { test, expect } = require('@playwright/test');
const { loginAs } = require('../support/login');
const db = require('../support/db');

test.use({ viewport: { width: 1280, height: 800 } });

test('client: the account button opens the account panel', async ({ page }) => {
  await loginAs(page, db.CLIENT);
  await page.goto('/#/');
  const btn = page.locator('.header [data-acc-open]');
  await expect(btn).toBeVisible();
  await expect(btn).toHaveAccessibleName('Account');
  await btn.click();
  const panel = page.locator('#accDrawer');
  await expect(panel).toHaveClass(/is-open/);
  await expect(btn).toHaveAttribute('aria-expanded', 'true');
  await expect(panel.locator('.acc-who')).toContainText('ZZ E2E Client');
  await expect(panel.locator('.acc-who')).toContainText('@' + db.CLIENT);
  await expect(panel.locator('.acc-who [data-logout]')).toBeVisible();
  await expect(panel.getByRole('link', { name: 'My account' })).toHaveAttribute('href', '#/account');
  await expect(panel.getByRole('link', { name: 'Settings' })).toHaveAttribute('href', '#/account/settings');
  expect(await panel.locator('.drawer-scrim').evaluate((el) => getComputedStyle(el).backdropFilter)).toContain('blur');
  await page.keyboard.press('Escape');
  await expect(panel).not.toHaveClass(/is-open/);
  await expect(btn).toBeFocused();                                             // back where the person was
  await btn.click();
  await panel.getByRole('link', { name: 'Settings' }).click();
  await expect(page).toHaveURL(/#\/account\/settings$/);
  await expect(panel).not.toHaveClass(/is-open/);
});

test('staff: the panel links to the staff dashboard, and Log out logs out', async ({ page }) => {
  await loginAs(page, db.CS);
  await page.goto('/#/');
  await page.locator('.header [data-acc-open]').click();
  const panel = page.locator('#accDrawer');
  await expect(panel.getByRole('link', { name: 'Staff dashboard' })).toBeVisible();
  await expect(panel.getByRole('link', { name: 'Settings' })).toHaveAttribute('href', '/staff/#/settings');
  await panel.locator('[data-logout]').click();
  await expect(panel).not.toHaveClass(/is-open/);
  await expect(page.locator('.header [data-auth-slot]').getByRole('link', { name: 'Log in' })).toBeVisible();
});
