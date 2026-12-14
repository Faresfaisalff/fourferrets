// The account panel slides out when it closes (it used to vanish at once), from the right side in English and
// from the left in Arabic. Animations on for this file only. Fake account only.
const { test, expect } = require('@playwright/test');
const { loginAs } = require('../support/login');
const db = require('../support/db');

test.use({ viewport: { width: 1280, height: 760 }, contextOptions: { reducedMotion: 'no-preference' } });

for (const [lng, side] of [['en', 'right'], ['ar', 'left']]) {
  test(`account panel (${lng}): opens at the ${side} and slides out when closed`, async ({ page }) => {
    await loginAs(page, db.CLIENT);
    await page.evaluate((l) => localStorage.setItem('ff_lang', l), lng);
    await page.goto('/#/'); await page.reload();
    await page.locator('.header [data-acc-open]').click();
    const panel = page.locator('#accDrawer .drawer-panel');
    await expect.poll(async () => { const b = await panel.boundingBox(); return side === 'right' ? Math.round(b.x + b.width) : Math.round(b.x); }).toBe(side === 'right' ? 1280 : 0);
    await expect(page.locator('#accDrawer .acc-who')).toBeInViewport();         // the person, at the bottom
    await page.keyboard.press('Escape');
    // a moment later it is part-way out and still drawn: an animation, not a jump
    await page.waitForTimeout(90);
    const mid = await page.evaluate(() => { const p = document.querySelector('#accDrawer .drawer-panel').getBoundingClientRect(); return { x: p.x, w: p.width, vis: getComputedStyle(document.querySelector('#accDrawer')).visibility }; });
    expect(mid.vis).toBe('visible');
    if (side === 'right') { expect(mid.x).toBeGreaterThan(1280 - mid.w + 5); expect(mid.x).toBeLessThan(1275); }
    else { expect(mid.x).toBeLessThan(-5); expect(mid.x).toBeGreaterThan(-mid.w + 5); }
    await expect(page.locator('#accDrawer')).toHaveCSS('visibility', 'hidden');   // then hidden
  });
}
