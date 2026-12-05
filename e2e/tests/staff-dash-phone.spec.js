// Phone width: Client users and Conversations show the list, then the opened item on its own (it used to open
// below a tall list, out of sight, so it looked like nothing happened). Fake accounts only (zz_e2e_*).
const { test, expect } = require('@playwright/test');
const { loginAs } = require('../support/login');
const db = require('../support/db');

test.use({ viewport: { width: 390, height: 844 } });

test('phone: a client user opens at the top, the list steps aside, "All client users" goes back', async ({ page }) => {
  await loginAs(page, db.CS);
  await page.goto('/staff/#/clients');
  await expect(page.locator('.cl-row').first()).toBeVisible();
  expect(await page.locator('.cl-row').count()).toBeLessThanOrEqual(200);               // never thousands at once
  await page.getByLabel('Search by name or username').fill(db.CLIENT);
  await page.locator(`.cl-row[data-key="${db.CLIENT}"]`).click();
  await expect(page).toHaveURL(new RegExp('#/clients/' + db.CLIENT + '$'));
  const card = page.locator('.cl-card');
  await expect(card).toBeInViewport();
  await expect(page.locator('.cl-list')).toBeHidden();
  await page.getByRole('link', { name: 'All client users' }).click();
  await expect(page).toHaveURL(/#\/clients$/);
  await expect(page.locator('.cl-list')).toBeVisible();
});

test('phone: a conversation opens on its own with the typing box; "All conversations" goes back', async ({ page }) => {
  await loginAs(page, db.CS);
  await page.goto('/staff/#/chat/' + db.CLIENT);
  await expect(page.locator('.ch-thread')).toBeInViewport();
  await expect(page.locator('.ch-list')).toBeHidden();
  await expect(page.locator('[data-ch-form]')).toBeVisible();
  await page.getByRole('link', { name: 'All conversations' }).click();
  await expect(page).toHaveURL(/#\/chat$/);
  await expect(page.locator('.ch-list')).toBeVisible();
  await expect(page.locator('.ch-thread')).toBeHidden();
});

test('phone: the bottom bar stays in the dashboard too, with Dashboard highlighted', async ({ page }) => {
  await loginAs(page, db.CS);
  for (const h of ['#/', '#/contracts', '#/clients', '#/chat']) {
    await page.goto('/staff/' + h);
    const bar = page.locator('.tabbar');
    await expect(bar).toBeInViewport();
    await expect(bar.locator('a.is-on')).toHaveText(/Dashboard/);
  }
  await page.locator('[data-menu-btn]').click();                                   // the side menu open: still there
  await expect(page.locator('.tabbar')).toBeInViewport();
});
