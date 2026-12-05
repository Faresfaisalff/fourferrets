// The rebuilt site inside the phone app (Capacitor is imitated; the app talks to the local test server).
const { test, expect } = require('@playwright/test');

test.use({ viewport: { width: 390, height: 844 } });
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'android', Plugins: {} };
    window.FF_APP_SERVER = 'http://localhost:5000';
    try { localStorage.setItem('ff_lang', 'en'); } catch (e) {}
  });
});

test('app: bottom tab bar, no cookie notice, tabs go to the right pages, opens on Home', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/#/trips');
  await expect(page).toHaveURL(/#\/$/);                       // the app always opens on Home
  await expect(page.locator('html')).toHaveClass(/is-native/);
  const tabs = page.locator('.tabbar');
  await expect(tabs).toBeVisible();
  await expect(page.locator('.cookie')).toHaveCount(0);
  await tabs.getByRole('link', { name: 'Trips' }).click();
  await expect(page).toHaveURL(/#\/trips$/);
  await expect(tabs.getByRole('link', { name: 'Trips' })).toHaveAttribute('aria-current', 'page');
  await tabs.getByRole('link', { name: 'Log in' }).click();
  await expect(page).toHaveURL(/#\/login$/);
  await expect(page.locator('.offline')).toBeHidden();
  expect(errors).toEqual([]);
});

// In the real app a folder address (/staff/) loads the site's own start page, so staff must be sent to the
// dashboard's file. Also: no offline helper inside the app (it isn't packed); the WhatsApp button shows before any login.
test('app: a staff login opens the dashboard file; no offline helper; the WhatsApp button is there for everyone', async ({ page }) => {
  const { run } = require('../support/login');
  const { CS } = require('../support/db');
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/#/');
  const wa = page.locator('.fab--wa');                                   // a visitor, not logged in
  await expect(wa).toBeVisible();
  await expect(wa).toHaveAttribute('href', /^https:\/\/wa\.me\/\d+/);
  expect(await page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length)).toBe(0);
  await page.locator('.tabbar').getByRole('link', { name: 'Log in' }).click();
  const form = page.getByTestId('login-form');
  await form.getByLabel('Username').fill(CS);
  await form.getByLabel('Password').fill(run().passwords[CS]);
  await form.getByRole('button', { name: 'Log in', exact: true }).click();
  await expect(page).toHaveURL(/\/staff\/index\.html(#\/?)?$/);
  await expect(page.locator('#sxSide')).toBeAttached();
  expect(errors).toEqual([]);
});

// The bottom bar never disappears (owner's rule): not while scrolling, typing in a form or changing pages.
test('app: the bottom bar stays on screen while scrolling, typing and changing pages', async ({ page }) => {
  await page.goto('/#/');
  const bar = page.locator('.tabbar');
  const onScreen = () => bar.evaluate((b) => { const r = b.getBoundingClientRect(), cs = getComputedStyle(b); return cs.display !== 'none' && cs.visibility !== 'hidden' && Number(cs.opacity) > 0.9 && r.top >= 0 && r.bottom <= innerHeight; });
  expect(await onScreen()).toBe(true);
  for (let i = 0; i < 6; i++) await page.mouse.wheel(0, 300);
  await page.waitForTimeout(500); expect(await onScreen()).toBe(true);                       // scrolling
  await bar.getByRole('link', { name: 'Log in' }).click();
  await page.getByTestId('login-form').getByLabel('Username').focus();
  await page.waitForTimeout(500); expect(await onScreen()).toBe(true);                       // typing in a form
  await bar.getByRole('link', { name: 'Trips' }).click();
  await page.waitForTimeout(300); expect(await onScreen()).toBe(true);                       // changing pages
});
