// The rebuilt site, Stage 2: logging in, the staff hand-off, old notification links, the client area.
// Uses only the fake accounts and contract made by global-setup (zz_e2e_*, ZZTEST-E2E-*).
const { test, expect } = require('@playwright/test');
const { run } = require('../support/login');
const { CLIENT, STAFF, CONTRACT } = require('../support/db');

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => { try { localStorage.setItem('ff_cookie_ok', '1'); if (!localStorage.getItem('ff_lang')) localStorage.setItem('ff_lang', 'en'); } catch (e) {} });
});

async function logIn(page, username) {
  await page.goto('/#/login');
  const form = page.getByTestId('login-form');
  await form.getByLabel('Username').fill(username);
  await form.getByLabel('Password').fill(run().passwords[username]);
  await form.getByRole('button', { name: 'Log in', exact: true }).click();
}

test('a page in the account sends a logged-out visitor to the login, then back', async ({ page }) => {
  await page.goto('/#/account/contract');
  await expect(page).toHaveURL(/#\/login\?next=%2Faccount%2Fcontract/);
  const form = page.getByTestId('login-form');
  await form.getByLabel('Username').fill(CLIENT);
  await form.getByLabel('Password').fill(run().passwords[CLIENT]);
  await form.getByRole('button', { name: 'Log in', exact: true }).click();
  await expect(page).toHaveURL(/#\/account\/contract$/);
  await expect(page.locator('.panel-title').first()).toContainText(CONTRACT);
});

test('a wrong password shows the error on the form', async ({ page }) => {
  await page.goto('/#/login');
  const form = page.getByTestId('login-form');
  await form.getByLabel('Username').fill(CLIENT);
  await form.getByLabel('Password').fill('Wrong-password-1!');
  await form.getByRole('button', { name: 'Log in', exact: true }).click();
  await expect(form.locator('[data-msg]')).toHaveClass(/is-error/);
  await expect(page).toHaveURL(/#\/login/);
});

test('client: account pages, the contract, saving the profile with the "from our site" header, logging out', async ({ page }) => {
  await logIn(page, CLIENT);
  await expect(page).toHaveURL(/#\/account$/);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Welcome');
  await expect(page.locator('.paid-bar')).toBeVisible();

  await page.getByRole('link', { name: 'Contract', exact: true }).click();
  await expect(page).toHaveURL(/#\/account\/contract$/);
  await expect(page.locator('.figures')).toBeVisible();

  await page.getByRole('link', { name: 'Settings' }).click();
  const form = page.locator('[data-profile]');
  await expect(form.getByLabel('Full name')).toHaveValue('ZZ E2E Client');
  for (const [label, value] of [['Email', 'zz_e2e@example.com'], ['Phone number', '01000000000'], ['Address', 'ZZTEST street']]) await form.getByLabel(label, { exact: true }).fill(value);
  await form.getByLabel('Password (to change your email)').fill(run().passwords[CLIENT]); // a new email needs the password
  const sent = page.waitForRequest((r) => r.url().endsWith('/api/me/profile') && r.method() === 'PUT');
  await form.getByRole('button', { name: 'Save changes' }).click();
  expect((await sent).headers()['x-ff-request']).toBe('1');
  await expect(form.locator('[data-msg]')).toHaveClass(/is-ok/);

  await page.getByRole('button', { name: 'Log out', exact: true }).click();
  await expect(page).toHaveURL(/#\/$/);
  expect(await page.evaluate(() => localStorage.getItem('ff_user'))).toBeNull();
});

test('old notification links go to the new pages', async ({ page }) => {
  await logIn(page, CLIENT);
  await expect(page).toHaveURL(/#\/account$/);
  for (const [old, now] of [['#my-contract', /#\/account\/contract$/], ['#my-trip-now', /#\/account\/trip-now$/], ['#my-trips', /#\/account$/]]) {
    await page.evaluate((h) => { location.hash = h; }, old);   // like a tapped notification on an open window
    await expect(page).toHaveURL(now);
  }
  await page.goto('/#reset=' + 'a'.repeat(64));
  await expect(page).toHaveURL(/#\/reset\?t=a{64}$/);
});

test('staff: the new login hands over to the staff dashboard at /staff/', async ({ page }) => {
  await logIn(page, STAFF);
  await expect(page).toHaveURL(/\/staff\/(#\/)?$/);
  await expect(page.locator('#sxSide')).toBeVisible();        // the staff dashboard's side menu
  // a client page sends staff back to their dashboard
  await page.goto('/#/account');
  await expect(page).toHaveURL(/\/staff\/(#\/)?$/);
});

test('a staff notification link goes to the staff site, which asks a logged-out person to log in', async ({ page }) => {
  await page.goto('/#booking-requests');
  await expect(page).toHaveURL(/\/#\/login$/);
});
