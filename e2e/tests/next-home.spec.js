// The rebuilt home page (frontend-next, Stage 1): English and Arabic, old links, offers, contact form.
// Offers and the contact form use faked server answers (ZZTEST data); nothing real is created.
const { test, expect } = require('@playwright/test');

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => { try { localStorage.setItem('ff_cookie_ok', '1'); if (!localStorage.getItem('ff_lang')) localStorage.setItem('ff_lang', 'en'); } catch (e) {} });
});

test('home shows the hero, departures and every section, with no errors', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Four journeys');
  for (const id of ['schedule', 'about', 'locations', 'faq', 'contact']) await expect(page.locator('#' + id)).toBeAttached();
  await expect(page.locator('#schedule .ticket, #schedule .tickets-empty').first()).toBeVisible();
  await expect(page.locator('#locations .branch')).toHaveCount(4);
  expect(errors).toEqual([]);
});

test('switching to Arabic turns the page right-to-left and is remembered', async ({ page }) => {
  await page.goto('/');
  await page.locator('[data-lang-btn="ar"]').click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('أربع رحلات');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.locator('#about .fact b').first()).toHaveText(/[٠-٩]/);
});

test('an old section link (#locations) opens the home page at that section', async ({ page }) => {
  await page.goto('/#locations');
  await expect(page.locator('#locations')).toBeInViewport({ ratio: 0.2 });
});

test('offers: hidden when there are none, shown with a safe button when there is one', async ({ page }) => {
  await page.route('**/api/offers', (r) => r.fulfill({ json: [] }));
  await page.goto('/');
  await expect(page.locator('#schedule')).toBeAttached();
  await expect(page.locator('#offers')).toHaveCount(0);

  await page.unroute('**/api/offers');
  await page.route('**/api/offers', (r) => r.fulfill({ json: [
    { _id: 'zz1', title: { en: 'ZZTEST Ramadan Umrah', ar: 'ZZTEST عمرة رمضان' }, text: { en: 'Fake offer for tests' }, ctaLink: '#schedule', ctaText: { en: 'See trips' } }
  ] }));
  await page.reload();
  const offer = page.locator('#offers .offer');
  await expect(offer).toHaveCount(1);
  await expect(offer.getByRole('link', { name: /See trips/ })).toHaveAttribute('href', '#schedule');
});

test('contact form: checks the fields, then sends with the "from our site" header', async ({ page }) => {
  let sent = null;
  await page.route('**/api/messages', async (r) => {
    sent = { body: r.request().postDataJSON(), header: r.request().headers()['x-ff-request'] };
    await r.fulfill({ status: 201, json: { ok: true } });
  });
  await page.goto('/#contact');
  const form = page.locator('[data-contact]');
  await form.getByRole('button', { name: 'Send message' }).click();
  await expect(form.locator('[data-cf-msg]')).not.toBeEmpty();
  expect(sent).toBeNull();

  await form.getByLabel('Full name').fill('ZZTEST Visitor');
  await form.getByLabel('Email').fill('zz_test@example.com');
  await form.getByLabel('Message').fill('Fake message from the tests');
  await form.getByRole('button', { name: 'Send message' }).click();
  await expect(form.locator('[data-cf-msg]')).toContainText('received your message');
  expect(sent.header).toBe('1');
  expect(sent.body).toMatchObject({ name: 'ZZTEST Visitor', email: 'zz_test@example.com' });
});

test('phone width: no sideways scrolling, menu opens and closes with Escape', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.locator('[data-menu-open]').click();
  await expect(page.locator('#drawer')).toHaveClass(/is-open/);
  await page.keyboard.press('Escape');
  await expect(page.locator('#drawer')).not.toHaveClass(/is-open/);
});
