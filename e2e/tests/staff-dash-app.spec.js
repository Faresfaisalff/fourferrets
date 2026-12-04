// The staff dashboard inside the phone app (Capacitor imitated): the launch screen is hidden and the
// Android back button closes an open window first, then goes back. In the app the site talks to the live
// server, so here it is pointed at this test server and every answer is made up: nothing real is read or sent.
const { test, expect } = require('@playwright/test');

test('phone app: splash hidden, back closes an open window, then goes back', async ({ page }) => {
  const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  const outside = [];
  page.on('request', (r) => { if (/fourferrets\.net/.test(r.url())) outside.push(r.url()); }); // never the live site (fonts from Google are fine)
  await page.route('**/api/**', (r) => {
    const p = new URL(r.request().url()).pathname;
    r.fulfill({ json: p === '/api/permissions/me' ? { contracts: { admin: true } } : p === '/api/offers/all' ? [] : {} });
  });
  await page.addInitScript(() => {
    window.FF_APP_SERVER = location.origin;
    window.__ff = { splash: 0, back: null, exit: 0 };
    window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'android', Plugins: {
      SplashScreen: { hide: () => { window.__ff.splash++; } }, StatusBar: { setStyle() {}, setBackgroundColor() {} },
      App: { addListener: (n, f) => { if (n === 'backButton') window.__ff.back = f; }, exitApp: () => { window.__ff.exit++; } } } };
    localStorage.setItem('ff_user', JSON.stringify({ username: 'zz_demo', role: 'admin', name: 'Demo Admin' }));
    localStorage.setItem('ff_token', 'zz-fake-token'); localStorage.setItem('ff_lang', 'en');
  });
  await page.goto('/staff/#/');
  await page.goto('/staff/#/offers');
  await page.getByRole('button', { name: 'New offer' }).first().click();
  await expect(page.getByRole('dialog')).toBeVisible();
  expect(await page.evaluate(() => window.__ff.splash)).toBeGreaterThan(0);
  await page.evaluate(() => window.__ff.back());          // 1st back: the window closes
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page).toHaveURL(/#\/offers$/);
  await page.evaluate(() => window.__ff.back());          // 2nd back: the page before
  await expect(page).toHaveURL(/#\/$/);
  expect(await page.evaluate(() => window.__ff.exit)).toBe(0);
  expect(outside).toEqual([]);
  expect(errs).toEqual([]);
});
