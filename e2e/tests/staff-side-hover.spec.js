// Computer: the folded side menu opens when the mouse comes near (pushing the page aside) and folds back when it
// leaves, also right after a click in it. Fake account only.
const { test, expect } = require('@playwright/test');
const { loginAs } = require('../support/login');
const db = require('../support/db');

test.use({ viewport: { width: 1280, height: 800 }, hasTouch: false });

test('folded menu opens on mouse-over and folds back after', async ({ page }) => {
  await loginAs(page, db.CS);
  await page.goto('/staff/');
  await page.evaluate(() => localStorage.setItem('ff_sx_folded', '1'));
  await page.reload();
  const label = page.locator('.sx-side-link .sx-side-label').first();
  const pageStart = async () => (await page.locator('.sx-frame').boundingBox()).x;
  await expect(label).toHaveCSS('opacity', '0');
  const before = await pageStart();
  // folded: the page starts after the icon column, and each icon sits in the middle of it
  expect(before).toBeLessThan(80);
  const ico = await page.locator('.sx-side-link .ico').first().boundingBox();
  expect(Math.abs(ico.x + ico.width / 2 - before / 2)).toBeLessThan(1.5);
  await page.mouse.move(20, 300);
  await expect(label).toHaveCSS('opacity', '1');
  await expect.poll(pageStart).toBeGreaterThan(before + 100);                  // the page moves aside, not covered
  await page.mouse.move(900, 300);
  await expect(label).toHaveCSS('opacity', '0');
  await expect.poll(pageStart).toBeLessThan(before + 5);
  // after clicking a menu item, moving the mouse away is enough to fold it (no click on the page needed)
  await page.mouse.move(20, 300);
  await expect(label).toHaveCSS('opacity', '1');
  await page.locator('.sx-side-link').nth(1).click();
  await page.mouse.move(900, 300);
  await expect(label).toHaveCSS('opacity', '0');
  await expect.poll(pageStart).toBeLessThan(before + 5);
  await page.evaluate(() => localStorage.removeItem('ff_sx_folded'));
});
