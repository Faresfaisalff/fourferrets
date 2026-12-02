// Logging in through the real login form, as a person would.
const fs = require('fs');
const path = require('path');
const { expect } = require('@playwright/test');

const run = () => JSON.parse(fs.readFileSync(path.join(__dirname, '..', '.auth', 'run.json'), 'utf8'));

/** Open the login page in English with the cookie notice answered, and log in. Staff land on /staff/, clients on #/account. */
async function loginAs(page, username) {
  await page.addInitScript(() => { try { localStorage.setItem('ff_cookie_ok', '1'); if (!localStorage.getItem('ff_lang')) localStorage.setItem('ff_lang', 'en'); } catch (e) {} });
  await page.goto('/#/login');
  const form = page.getByTestId('login-form');
  await form.getByLabel('Username').fill(username);
  await form.getByLabel('Password').fill(run().passwords[username]);
  await form.getByRole('button', { name: 'Log in', exact: true }).click();
  await expect(page).not.toHaveURL(/#\/login/);
}

module.exports = { loginAs, run };
