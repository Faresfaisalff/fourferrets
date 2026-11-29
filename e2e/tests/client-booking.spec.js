// Flow 1: a client logs in, sees the trips, and books one on their own contract.
const { test, expect } = require('@playwright/test');
const db = require('../support/db');
const { loginAs, run } = require('../support/login');

// Every test starts with no bookings on the test contract (tests don't depend on each other).
test.beforeEach(async () => { await db.resetBookings(); });
test.afterAll(async () => { await db.disconnect(); });

test('client books a 9-night trip on their 18-night contract', async ({ page }) => {
  await loginAs(page, db.CLIENT);

  // The client area shows the trip with its "Reserve this trip" button.
  const card = page.locator('#clientScheduleList .sched-card', { hasText: db.TRIP });
  await expect(card).toBeVisible();
  await expect(card).toContainText('seats left');
  await card.getByRole('button', { name: 'Reserve this trip' }).click();

  // The booking window: the contract is chosen, the traveller's name is filled in from the contract.
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('heading', { name: /Book a trip/ })).toBeVisible();
  await expect(dialog.getByLabel('Book on contract')).toHaveValue(db.CONTRACT);
  await expect(dialog.locator('[data-p="name"]').first()).toHaveValue('ZZ E2E Client');
  await dialog.getByRole('button', { name: 'Book the trip' }).click();

  // Sent, and waiting for the company's approval.
  await expect(dialog.getByRole('heading', { name: 'Booking request sent' })).toBeVisible();
  await dialog.getByRole('button', { name: 'Close' }).last().click();
  await expect(dialog).toBeHidden();

  // It shows under "My reservations".
  await expect(page.locator('#clientReservationsBox')).toContainText(db.TRIP);

  // The server recorded one pending booking that took the trip's 9 nights from the contract.
  const bookings = await db.bookingsNow();
  expect(bookings).toHaveLength(1);
  expect(bookings[0].status).toBe('pending');
  expect(bookings[0].nightsCharged).toBe(9);
  const c = await db.contractNow();
  expect(c.websiteNights).toBe(9);
});

test('the same contract cannot book the same trip twice', async ({ page }) => {
  await db.makeBooking(run().tripId); // already booked once
  await loginAs(page, db.CLIENT);
  const card = page.locator('#clientScheduleList .sched-card', { hasText: db.TRIP });
  await card.getByRole('button', { name: 'Reserve this trip' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Book the trip' }).click();
  await expect(dialog.locator('#cbError')).toContainText('already has a booking on this trip');
  expect(await db.bookingsNow()).toHaveLength(1);
});
