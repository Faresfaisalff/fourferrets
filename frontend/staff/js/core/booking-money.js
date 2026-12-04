// Booking extras and money (same rules as frontend/staff/js/app.js@before-staff-switch 2547-2600): the extras catalog, what a
// traveller ticked, and what the client owes for the extras after any discount.
import { api } from '../../../js/core/api.js';
import { tr, isAr } from '../../../js/core/i18n.js';

let catalog = [];
const OLD_EXTRAS = ['breakfast', 'lunch', 'dinner', 'train', 'visa'];

export async function loadCatalog(tripId) {
  try { catalog = (await api('/reservations/extra-prices' + (tripId ? '?trip=' + encodeURIComponent(tripId) : ''))).catalog || []; } catch (e) { /* keep the last */ }
  return catalog;
}
export const xName = (x) => (isAr() && x.ar ? x.ar : x.en || x.key);

/** Name and icon of an extra on a booking: as it was when booked, else today's list. */
export function bookingXInfo(r, k) {
  const p = r && r.extraPrices && r.extraPrices[k];
  if (p && typeof p === 'object') return { icon: p.icon || '', name: xName({ ...p, key: k }) };
  const c = catalog.find((x) => x.key === k);
  if (c) return { icon: c.icon, name: xName(c) };
  return { icon: '', name: tr('bk.x.' + k) };
}
/** Extras ticked for a traveller (older bookings stored breakfast: true, ...). */
export const travExtras = (x) => (Array.isArray(x.extras) ? x.extras : OLD_EXTRAS.filter((k) => x[k]));

/** What the client should pay for the extras (after discount), what they paid, and what's left. */
export function extrasMoney(r) {
  const due = Math.max(0, (r.extrasTotal || 0) - (r.discountAmount || 0));
  const paid = r.extrasPaid || 0;
  return { due, paid, remaining: Math.max(0, Math.round((due - paid) * 100) / 100), done: due > 0 && paid >= due - 0.001 };
}

/** The hotels of a booking (newer: lists per city; older: one hotel per city). */
export function hotelNamesOf(r) {
  const h = (r && r.hotelNames) || {};
  const old = (r && r.hotels) || {};
  const city = (c) => ((h[c] || []).length ? h[c] : old[c] && old[c].name ? [old[c].name] : []);
  return { makkah: city('makkah'), madinah: city('madinah') };
}
