// Computer: the folded side menu opens when the mouse comes near (pushing the page aside) and folds back when it leaves. Fake account only.
const { test, expect } = require('@playwright/test');
const { loginAs } = require('../support/login');
const db = require('../support/db');

test.use({ viewport: { width: 1280, height: 800 }, hasTouch: false });

test('folded menu opens on mouse-over and folds back after', async ({ page }) => {
  await loginAs(page, db.CS);
  await page.goto('/staff/');
  await page.evaluate(() => localStorage.setItem('ff_sx_folded', '1'));
  await page.reload();
  const side = page.locator('.sx-side');
  const label = page.locator('.sx-side-label').first();
  await expect(label).toHaveCSS('opacity', '0');
  const folded = (await side.boundingBox()).width;
  // folded: each icon sits in the middle of its square
  const link = await page.locator('.sx-side-link').first().boundingBox(), ico = await page.locator('.sx-side-link .ico').first().boundingBox();
  expect(Math.abs((ico.x + ico.width / 2) - (link.x + link.width / 2))).toBeLessThan(1.5);
  const pageStart = async () => (await page.locator('.sx-frame').boundingBox()).x;
  const before = await pageStart();
  await page.mouse.move(20, 300);
  await expect(label).toHaveCSS('opacity', '1');
  await expect.poll(async () => (await side.boundingBox()).width).toBeGreaterThan(folded + 100);
  await expect.poll(pageStart).toBeGreaterThan(before + 100);                  // the page moves aside, not covered
  await page.mouse.move(900, 300);
  await expect(label).toHaveCSS('opacity', '0');
  await page.evaluate(() => localStorage.removeItem('ff_sx_folded'));
});
