// The new staff dashboard (preview at /staff-next/), Stage 1: who gets in, each employee sees only what the
// Admin gave them, old notification links, language, phone menu. Fake accounts only (zz_e2e_*).
const { test, expect } = require('@playwright/test');
const { loginAs } = require('../support/login');
const { CLIENT, STAFF, NOACCESS } = require('../support/db');

const errorsOf = (page) => { const errs = []; page.on('pageerror', (e) => errs.push(e.message)); return errs; };
const menu = (page) => page.locator('[data-side-nav]');

test('an employee with contracts access only: Today, Contracts and the guide; nothing else opens', async ({ page }) => {
  const errs = errorsOf(page);
  await loginAs(page, STAFF);
  await page.goto('/staff-next/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText(/Good (morning|afternoon|evening)/);
  await expect(menu(page).getByRole('link')).toHaveText(['Today', 'Contracts', 'Makkah & Madinah guide'].map((t) => new RegExp(t.split(' ')[0])));
  await expect(menu(page).getByRole('link', { name: /Reservations/ })).toHaveCount(0);
  await expect(page.locator('.sx-stats')).toHaveCount(0);                    // no money summary without that power

  // a section they don't have, by address: the no-access card, not the section
  await page.goto('/staff-next/#/bookings');
  await expect(page.getByText('You don\'t have access to this section')).toBeVisible();
  // an old phone-notification link goes to the same place in the new dashboard (and is still checked)
  await page.goto('/staff-next/#booking-requests');
  await expect(page).toHaveURL(/\/staff-next\/#\/bookings\/requests$/);
  await expect(page.getByText('You don\'t have access to this section')).toBeVisible();

  // their own section: the menu marks it
  await menu(page).getByRole('link', { name: 'Contracts' }).click();
  await expect(page).toHaveURL(/#\/contracts$/);
  await expect(menu(page).getByRole('link', { name: 'Contracts' })).toHaveAttribute('aria-current', 'page');
  expect(errs).toEqual([]);
});

test('an employee the Admin gave nothing sees the "ask the Admin" card', async ({ page }) => {
  await loginAs(page, NOACCESS);
  await page.goto('/staff-next/');
  await expect(page.getByText('Ask the Admin to give you access')).toBeVisible();
  await expect(menu(page).getByRole('link', { name: 'Contracts' })).toHaveCount(0);
});

test('clients and logged-out visitors never see the dashboard', async ({ page }) => {
  await page.goto('/staff-next/');
  await expect(page).toHaveURL(/\/#\/login$/);
  await loginAs(page, CLIENT);
  await page.goto('/staff-next/');
  await expect(page).toHaveURL(/\/#\/account$/);
});

test('Arabic turns the dashboard right-to-left; the account menu logs out', async ({ page }) => {
  await loginAs(page, STAFF);
  await page.goto('/staff-next/');
  await page.getByRole('button', { name: 'ع' }).click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(menu(page).getByRole('link', { name: 'العقود' })).toBeVisible();
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');           // remembered
  await page.getByRole('button', { name: 'EN' }).click();
  await page.locator('[data-user-btn]').click();
  await page.getByRole('button', { name: 'Log out' }).click();
  await expect(page).toHaveURL(/localhost:\d+\/(#\/)?$/);
  expect(await page.evaluate(() => localStorage.getItem('ff_user'))).toBeNull();
});

test('phone width: the menu opens as a drawer and closes with Escape; no sideways scrolling', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await loginAs(page, STAFF);
  await page.goto('/staff-next/');
  const btn = page.getByRole('button', { name: 'Open the menu' });
  await btn.click();
  await expect(page.locator('html')).toHaveClass(/sx-drawer-open/);
  await expect(menu(page).getByRole('link', { name: 'Contracts' })).toBeInViewport();
  await page.keyboard.press('Escape');
  await expect(page.locator('html')).not.toHaveClass(/sx-drawer-open/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
