// The rebuilt site, Stage 3: booking a trip, my bookings with papers, Hajj pages, the guide.
// Fake data only: the test client, contract and trip from global-setup (ZZTEST-E2E-*, zz_e2e_*).
const { test, expect } = require('@playwright/test');
const db = require('../support/db');
const { run } = require('../support/login');

test.beforeEach(async ({ page }) => {
  await db.resetBookings();
  await page.addInitScript(() => { try { localStorage.setItem('ff_cookie_ok', '1'); if (!localStorage.getItem('ff_lang')) localStorage.setItem('ff_lang', 'en'); } catch (e) {} });
});
test.afterAll(async () => { await db.disconnect(); });

async function logIn(page, next) {
  await page.goto('/#/login' + (next ? '?next=' + encodeURIComponent(next) : ''));
  const form = page.getByTestId('login-form');
  await form.getByLabel('Username').fill(db.CLIENT);
  await form.getByLabel('Password').fill(run().passwords[db.CLIENT]);
  await form.getByRole('button', { name: 'Log in', exact: true }).click();
  await expect(page).not.toHaveURL(/#\/login/);   // wait until the login has finished
}
// a tiny fake JPEG for the paper uploads
const fakePhoto = { name: 'zztest-photo.jpg', mimeType: 'image/jpeg', buffer: Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0, 0xff, 0xd9]) };

test('a visitor sees "Sign in to book" on a departure and comes back to the booking after logging in', async ({ page }) => {
  await page.goto('/#/trips');
  const card = page.locator('.ticket', { hasText: db.TRIP });
  await card.getByRole('link', { name: 'Sign in to book' }).click();
  await expect(page).toHaveURL(/#\/login\?next=/);
  const form = page.getByTestId('login-form');
  await form.getByLabel('Username').fill(db.CLIENT);
  await form.getByLabel('Password').fill(run().passwords[db.CLIENT]);
  await form.getByRole('button', { name: 'Log in', exact: true }).click();
  await expect(page).toHaveURL(new RegExp('#/account/book/' + run().tripId + '$'));
  await expect(page.locator('select[name="contractNo"]')).toHaveValue(db.CONTRACT);
});

test('client books a trip with a photo: one pending booking that takes 9 nights, shown with its paper', async ({ page }) => {
  await logIn(page, '/account/book/' + run().tripId);
  await expect(page.locator('[data-person="0"] [name="name"]')).toHaveValue('ZZ E2E Client');
  await expect(page.getByText(/no fees|fees/i).first()).toBeVisible();   // fees are told by Customer Service, never shown
  await page.locator('[data-file="0:photo"]').setInputFiles(fakePhoto);
  await expect(page.locator('.paper.is-done')).toHaveCount(1);
  await page.getByRole('button', { name: 'Book the trip' }).click();
  await expect(page.getByRole('heading', { name: 'Booking request sent' })).toBeVisible();

  const bookings = await db.bookingsNow();
  expect(bookings).toHaveLength(1);
  expect(bookings[0].status).toBe('pending');
  expect(bookings[0].nightsCharged).toBe(9);
  expect((bookings[0].documents || []).map((d) => d.kind)).toEqual(['photo']);

  await page.getByRole('link', { name: 'See my bookings' }).click();
  const b = page.locator('.booking', { hasText: db.TRIP });
  await expect(b).toContainText('Waiting');
  await expect(b.locator('.paper.is-done')).toHaveCount(1);
});

test('a name is required, and a second booking on the same trip is refused', async ({ page }) => {
  await db.makeBooking(run().tripId);
  await logIn(page, '/account/book/' + run().tripId);
  await page.locator('[data-person="0"] [name="name"]').fill('');
  await page.getByRole('button', { name: 'Book the trip' }).click();
  await expect(page.locator('[data-msg]')).toHaveClass(/is-error/);
  await page.locator('[data-person="0"] [name="name"]').fill('ZZ E2E Client');
  await page.getByRole('button', { name: 'Book the trip' }).click();
  await expect(page.locator('[data-msg]')).toContainText('already has a booking');
  expect(await db.bookingsNow()).toHaveLength(1);
});

test('Hajj page, my Hajj page and the guide open for the client without errors', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await logIn(page);
  await page.goto('/#/hajj');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.goto('/#/account/hajj');
  await expect(page.locator('.acc-nav [aria-current="page"]')).toContainText('Hajj');
  await page.goto('/#/guide');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.locator('.place, .empty').first()).toBeVisible();
  expect(errors).toEqual([]);
});

test('Hajj form: papers are required first, and a server error lands on the right person and field', async ({ page }) => {
  const season = { _id: 'zzseason', year: 2027, title: { en: 'ZZTEST season' }, lottery: { enabled: true, open: true, fee: 100 }, direct: { enabled: false },
    packages: [{ _id: 'zzpkg', name: { en: 'ZZTEST package' }, price: 200000, seatsLeft: 50, forLottery: true, active: true }] };
  await page.route('**/api/hajj/public', (r) => r.fulfill({ json: [season] }));
  let sent = null;
  await page.route('**/api/hajj/apply', async (r) => { sent = r.request().postDataJSON(); await r.fulfill({ status: 400, json: { error: 'ZZTEST: check the ID number', index: 1, field: 'idNumber' } }); });
  await logIn(page, '/hajj/apply?season=zzseason&type=lottery');
  await expect(page.locator('[data-hajj]')).toBeVisible();
  await page.getByRole('button', { name: 'Add a person' }).click();
  await page.locator('[data-person="0"] [data-p="name"]').fill('ZZ Test One Person');
  await page.locator('[data-person="1"] [data-p="name"]').fill('ZZ Test Two Person');
  await page.getByRole('button', { name: 'Enter the lottery' }).click();
  await expect(page.locator('[data-msg]')).toHaveClass(/is-error/);
  expect(sent).toBeNull();                                   // nothing sent without the ID papers
  for (const i of [0, 1]) for (const k of ['idFront', 'idBack', 'photo']) await page.locator(`[data-file="${i}:${k}"]`).setInputFiles(fakePhoto);
  await page.getByRole('button', { name: 'Enter the lottery' }).click();
  await expect(page.locator('[data-msg]')).toContainText('ZZTEST: check the ID number');
  await expect(page.locator('[data-person="1"] [data-p="idNumber"]')).toBeFocused();
  expect(sent.applicants).toHaveLength(2);
  expect(sent.applicants[0].files).toBeUndefined();          // files are uploaded after, never in the form data
});
