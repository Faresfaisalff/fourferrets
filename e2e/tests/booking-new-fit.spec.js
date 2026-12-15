// The new-booking form with many extras: the extras table scrolls inside its own box and never widens
// the page (it used to push the page past the screen, cutting off the top bar and the fields). EN and AR.
// Fake records only (ZZTEST-E2E-*, zz_e2e_*).
const { test, expect } = require('@playwright/test');
const db = require('../support/db');
const { loginAs } = require('../support/login');

test.afterAll(async () => { await db.disconnect(); });

for (const lang of ['en', 'ar']) {
  test(`new-booking form fits the screen (${lang})`, async ({ page }) => {
    await page.setViewportSize({ width: 1600, height: 900 });
    await loginAs(page, db.CS);
    await page.evaluate((l) => localStorage.setItem('ff_lang', l), lang);
    await page.goto('/staff/#/bookings/new?contract=' + db.CONTRACT);
    await expect(page.locator('.bk-trav')).toBeVisible();
    const fit = await page.evaluate(() => {
      const de = document.documentElement, main = document.querySelector('.sx-main');
      const wrap = document.querySelector('.bk-trav-wrap');
      return { page: de.scrollWidth - de.clientWidth, main: main.scrollWidth - main.clientWidth,
        wrapRight: wrap.getBoundingClientRect().right, wrapLeft: wrap.getBoundingClientRect().left, vw: de.clientWidth };
    });
    expect(fit.page).toBeLessThanOrEqual(0);                 // no sideways page scroll
    expect(fit.main).toBeLessThanOrEqual(0);                 // the main area keeps its width
    expect(fit.wrapLeft).toBeGreaterThanOrEqual(0);           // the table box stays on screen
    expect(fit.wrapRight).toBeLessThanOrEqual(fit.vw);
  });
}
