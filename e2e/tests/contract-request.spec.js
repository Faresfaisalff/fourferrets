// Anyone can sign up, and from their account ask for a new contract (people, hotel stars, cash or installments,
// years). Customer Service sees it in the Inbox and marks it; the person sees where it stands.
// Fake accounts only (zz_e2e_*); the sign-up account and its requests are removed by the clean-up.
const { test, expect } = require('@playwright/test');
const crypto = require('crypto');
const { loginAs } = require('../support/login');
const { CS, STAFF, SIGNUP } = require('../support/db');

test.describe.configure({ mode: 'serial' });
// the answer's status for a GET made by the page itself (the site's own request helper, with this login)
const statusOf = (page, path) => page.evaluate(async (p) => { const { api } = await import('/js/core/api.js'); try { await api(p); return 200; } catch (e) { return e.status; } }, path);
const password = 'Zz!' + crypto.randomBytes(9).toString('base64url') + '9a';

test('a new person signs up and asks for a contract; Customer Service marks it', async ({ page, browser }) => {
  await page.addInitScript(() => { try { localStorage.setItem('ff_cookie_ok', '1'); localStorage.setItem('ff_lang', 'en'); } catch (e) {} });
  await page.goto('/#/signup');
  await expect(page.getByText('Sign-up is open to everyone')).toBeVisible();
  const f = page.locator('[data-form="signup"]');
  await f.getByLabel('Full name').fill('ZZ E2E Newcomer');
  await f.getByLabel('Username').fill(SIGNUP);
  await f.getByLabel('Password').fill(password);
  await f.getByLabel('Email').fill('zz_e2e_signup@example.com');
  await f.getByLabel('Phone number').fill('01000000001');
  await f.getByLabel('Address').fill('ZZTEST street');
  await f.getByRole('button', { name: 'Create account' }).click();
  await expect(page).toHaveURL(/#\/account$/);

  // the button on the account page
  await page.getByRole('link', { name: 'Request a new contract' }).first().click();
  await expect(page).toHaveURL(/#\/account\/request$/);
  const form = page.locator('[data-request]');
  await form.getByRole('button', { name: 'Send the request' }).click();               // nothing chosen yet
  await expect(form.locator('[data-err="stars"]')).toHaveText('Choose the hotel stars'); // the error is under its own field
  await expect(form.getByRole('radio', { name: /3 stars/ })).toHaveAttribute('aria-invalid', 'true');
  await form.getByRole('button', { name: 'One person more' }).click();                 // 2 → 3 with the + button
  await expect(form.getByLabel('Number of people', { exact: true })).toHaveValue('3');
  await form.getByText('4 stars').click();
  await form.getByText('Installments', { exact: true }).click();
  await form.getByLabel('Years of the contract', { exact: true }).selectOption('3');
  await form.getByRole('button', { name: 'Send the request' }).click();
  await expect(page.locator('[data-request] [data-msg]')).toHaveText('Request sent. We will call you soon');
  const mine = page.locator('.row', { hasText: '3 people' });
  await expect(mine).toContainText('4 stars');
  await expect(mine).toContainText('Installments');
  await expect(mine).toContainText('3 years');
  await expect(mine).toContainText('Sent');

  // a second one, withdrawn
  await form.getByLabel('Number of people', { exact: true }).fill('1');
  await form.getByText('3 stars').click();
  await form.getByText('Cash', { exact: true }).click();
  await form.getByLabel('Years of the contract', { exact: true }).selectOption('1');
  await form.getByRole('button', { name: 'Send the request' }).click();
  const second = page.locator('.row', { hasText: '1 person' });
  await expect(second).toBeVisible();
  page.once('dialog', (d) => d.accept());
  await second.getByRole('button', { name: 'Withdraw' }).click();
  await expect(second).toHaveCount(0);
  await expect(page.locator('[data-req-msg]')).toHaveText('Request withdrawn');

  // the staff list is not for clients
  expect(await statusOf(page, '/contract-requests')).toBe(403);
  // the overview says where the request stands
  await page.goto('/#/account');
  await expect(page.locator('.req-card')).toContainText('Your request is with Customer Service');

  // Customer Service: the Inbox has it, with a counter
  const cs = await browser.newContext();
  const sp = await cs.newPage();
  await loginAs(sp, CS);
  await sp.goto('/staff/#/inbox/requests');
  const card = sp.locator('.ib-req', { hasText: 'ZZ E2E Newcomer' });
  await expect(card).toContainText('3 people');
  await expect(card).toContainText('4 stars');
  await expect(card).toContainText('01000000001');
  await expect(sp.locator('[data-side-nav] [data-badge="inbox"]')).toBeVisible();
  await card.getByRole('button', { name: 'Mark as called' }).click();
  await expect(sp.locator('.ib-req', { hasText: 'ZZ E2E Newcomer' })).toHaveCount(0);   // gone from "New"
  await sp.getByRole('button', { name: 'Called' }).click();
  await expect(sp.locator('.ib-req', { hasText: 'ZZ E2E Newcomer' })).toContainText('Called');
  await cs.close();

  // the person sees it, and can no longer withdraw it
  await page.goto('/#/account/request');
  await expect(page.locator('.row', { hasText: '3 people' })).toContainText('We called you');
  await expect(page.locator('.row', { hasText: '3 people' }).getByRole('button', { name: 'Withdraw' })).toHaveCount(0);
});

test('an employee without the Inbox power can\'t see contract requests', async ({ page }) => {
  await loginAs(page, STAFF);
  expect(await statusOf(page, '/contract-requests')).toBe(403);
});
