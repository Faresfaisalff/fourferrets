// The extras that can be ticked on a booking (meals, train, visa, transport, upgrades, ...),
// each with a price per traveller for an adult, a child and an infant. Set by the Admin only.
// Like the old system's fee groups (VisaFees_Adult / _Chd / _Infnt, MealFees_..., OtherFees_...).
const Setting = require('../models/Setting');

const KEY = 'bookingExtras';
const OLD_KEY = 'bookingExtraPrices'; // one price per extra, before ages existed
const AGES = ['adult', 'child', 'infant'];
// 'trip' = charged once per traveller; 'night' = charged per extra night per traveller.
const UNITS = ['trip', 'night'];
// Charged automatically for each traveller above the persons the contract covers.
const EXTRA_PERSON = 'extraPerson';

// Built-in extras. The first five existed before; the rest come from the old system and start
// turned off until the Admin gives them a price and turns them on.
const BUILT_IN = [
  { key: 'breakfast', en: 'Breakfast', ar: 'إفطار', icon: '☕', unit: 'trip', active: true },
  { key: 'lunch', en: 'Lunch', ar: 'غداء', icon: '🍽', unit: 'trip', active: true },
  { key: 'dinner', en: 'Dinner', ar: 'عشاء', icon: '🌙', unit: 'trip', active: true },
  { key: 'train', en: 'Train', ar: 'قطار', icon: '🚆', unit: 'trip', active: true },
  { key: 'visa', en: 'Visa, flight & barcode', ar: 'تأشيرة وطيران وباركود', icon: '🛂', unit: 'trip', active: true },
  { key: 'visaOnly', en: 'Visa only', ar: 'تأشيرة فقط', icon: '🛂', unit: 'trip', active: true },
  { key: 'ticket', en: 'Flight ticket only', ar: 'تذكرة طيران فقط', icon: '✈', unit: 'trip', active: false },
  { key: 'transport', en: 'Transportation', ar: 'انتقالات', icon: '🚌', unit: 'trip', active: false },
  { key: 'hotelUpgrade', en: 'Hotel upgrade', ar: 'ترقية الفندق', icon: '🏨', unit: 'trip', active: false },
  { key: 'umrahUpgrade', en: 'Umrah program upgrade', ar: 'ترقية برنامج العمرة', icon: '⭐', unit: 'trip', active: false },
  { key: 'courtesy', en: 'Courtesy', ar: 'مجاملة', icon: '🤝', unit: 'trip', active: false },
  { key: 'stay', en: 'Stay fees', ar: 'رسوم إقامة', icon: '🛌', unit: 'trip', active: false },
  { key: 'extraNight', en: 'Extra nights', ar: 'ليالي إضافية', icon: '🌃', unit: 'night', active: false },
  { key: EXTRA_PERSON, en: 'Extra person (above the contract)', ar: 'فرد إضافي (زيادة عن العقد)', icon: '➕', unit: 'trip', active: false, auto: true },
  { key: 'other', en: 'Other fees', ar: 'رسوم أخرى', icon: '📦', unit: 'trip', active: false }
];
const BUILT_IN_KEYS = new Set(BUILT_IN.map((x) => x.key));

const money = (v) => { const n = Number(v); return isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : 0; };
const text = (v, max) => (typeof v === 'string' || typeof v === 'number' ? String(v) : '').trim().slice(0, max);

/** Clean one extra from the Admin (or storage). Returns null if it can't be used. */
function cleanItem(x, fallback = {}) {
  if (!x || typeof x !== 'object') return null;
  const key = text(x.key, 40);
  if (!/^[A-Za-z][A-Za-z0-9_]*$/.test(key)) return null;
  const builtIn = BUILT_IN.find((b) => b.key === key);
  const p = x.prices || {};
  const item = {
    key,
    en: text(x.en, 60) || (builtIn && builtIn.en) || fallback.en || key,
    ar: text(x.ar, 60) || (builtIn && builtIn.ar) || fallback.ar || '',
    icon: text(x.icon, 4) || (builtIn && builtIn.icon) || '•',
    unit: UNITS.includes(x.unit) ? x.unit : (builtIn && builtIn.unit) || 'trip',
    prices: { adult: money(p.adult), child: money(p.child), infant: money(p.infant) },
    active: !!x.active,
    builtIn: !!builtIn
  };
  if (key === EXTRA_PERSON) { item.unit = 'trip'; item.auto = true; } // never ticked by hand
  return item;
}

/** The full list (on and off), built-ins first in their order, then the Admin's own. */
async function getCatalog() {
  const doc = await Setting.findOne({ key: KEY }).lean();
  let saved = doc && Array.isArray(doc.value) ? doc.value : null;
  if (!saved) {
    // First run: start from the old one-price list, the same price for every age.
    const old = await Setting.findOne({ key: OLD_KEY }).lean();
    const prices = (old && old.value) || {};
    saved = BUILT_IN.map((b) => ({ ...b, prices: { adult: prices[b.key] || 0, child: prices[b.key] || 0, infant: prices[b.key] || 0 } }));
  }
  const byKey = new Map(saved.map((x) => [x && x.key, x]));
  const out = BUILT_IN.map((b) => cleanItem({ ...b, ...(byKey.get(b.key) || {}), key: b.key }));
  saved.forEach((x) => { if (x && !BUILT_IN_KEYS.has(x.key)) { const c = cleanItem(x); if (c) out.push(c); } });
  return out;
}

/** Save the whole list (Admin). Built-ins can't be removed, only turned off. */
async function setCatalog(list, adminUsername) {
  if (!Array.isArray(list)) throw Object.assign(new Error('Send the list of extras.'), { status: 400 });
  const seen = new Set();
  const items = [];
  for (const raw of list.slice(0, 60)) {
    const c = cleanItem(raw);
    if (!c || seen.has(c.key)) continue;
    seen.add(c.key);
    items.push(c);
  }
  BUILT_IN.forEach((b) => { if (!seen.has(b.key)) items.push(cleanItem({ ...b, active: false })); });
  await Setting.findOneAndUpdate({ key: KEY }, { key: KEY, value: items, updatedBy: adminUsername }, { upsert: true });
  return getCatalog();
}

/**
 * A trip's own prices: { key: { adult, child, infant } } (each age optional). An age left empty
 * uses the general price. Returns the cleaned object (only real numbers kept).
 */
function cleanTripPrices(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object') return out;
  Object.entries(raw).slice(0, 60).forEach(([key, p]) => {
    if (!/^[A-Za-z][A-Za-z0-9_]*$/.test(key) || !p || typeof p !== 'object') return;
    const one = {};
    AGES.forEach((a) => { if (p[a] !== '' && p[a] != null && isFinite(Number(p[a])) && Number(p[a]) >= 0) one[a] = money(p[a]); });
    if (Object.keys(one).length) out[key] = one;
  });
  return out;
}

/** The catalog with a trip's own prices in place of the general ones (tripPrices marks which ages). */
function withTripPrices(catalog, schedule) {
  const own = cleanTripPrices(schedule && schedule.extraPrices);
  return catalog.map((x) => (own[x.key]
    ? { ...x, general: { ...x.prices }, prices: { ...x.prices, ...own[x.key] }, tripPrices: own[x.key] }
    : { ...x, general: { ...x.prices } }));
}

/**
 * Prices frozen on a booking: { key: { en, ar, icon, unit, adult, child, infant } } for the
 * extras that are on. Later price changes don't touch existing bookings.
 */
function snapshotOf(catalog) {
  const out = {};
  catalog.filter((x) => x.active).forEach((x) => {
    out[x.key] = { en: x.en, ar: x.ar, icon: x.icon, unit: x.unit, adult: x.prices.adult, child: x.prices.child, infant: x.prices.infant };
  });
  return out;
}

/** Price of one extra for one age on a booking (old bookings stored a single number). */
function priceOf(snapshot, key, age) {
  const p = snapshot && snapshot[key];
  if (p == null) return 0;
  if (typeof p === 'number') return p;
  return Number(p[AGES.includes(age) ? age : 'adult']) || 0;
}
const unitOf = (snapshot, key) => (snapshot && snapshot[key] && snapshot[key].unit) || 'trip';

/** The extras ticked for one traveller (also reads the old breakfast: true style). */
function extrasOf(t) {
  if (!t) return [];
  if (Array.isArray(t.extras)) return t.extras;
  return ['breakfast', 'lunch', 'dinner', 'train', 'visa'].filter((k) => t[k]);
}

/**
 * Fees for a booking's travellers at its frozen prices.
 * Returns { perTraveler: [..], total, lines: [{ key, en, ar, icon, unit, adult, child, infant, count, amount }] }
 * where adult/child/infant are how many travellers of each age have that extra.
 */
function feesFor(travelers, snapshot, extraNights = 0) {
  const lines = new Map();
  const add = (key, age, amount) => {
    const s = (snapshot && snapshot[key]) || {};
    if (!lines.has(key)) lines.set(key, { key, en: s.en || key, ar: s.ar || '', icon: s.icon || '', unit: unitOf(snapshot, key), adult: 0, child: 0, infant: 0, count: 0, amount: 0 });
    const l = lines.get(key);
    l[AGES.includes(age) ? age : 'adult']++;
    l.count++;
    l.amount = money(l.amount + amount);
  };
  const nights = Math.max(0, Number(extraNights) || 0);
  const perTraveler = (travelers || []).map((t) => {
    let sum = 0;
    extrasOf(t).forEach((k) => {
      if (k === EXTRA_PERSON) return; // only added automatically, below
      const amount = priceOf(snapshot, k, t.age) * (unitOf(snapshot, k) === 'night' ? nights : 1);
      sum += amount;
      add(k, t.age, amount);
    });
    if (t.extraPerson) { const amount = priceOf(snapshot, EXTRA_PERSON, t.age); sum += amount; add(EXTRA_PERSON, t.age, amount); }
    return money(sum);
  });
  return { perTraveler, total: money(perTraveler.reduce((a, b) => a + b, 0)), lines: [...lines.values()] };
}

module.exports = { AGES, UNITS, EXTRA_PERSON, BUILT_IN, getCatalog, setCatalog, cleanTripPrices, withTripPrices, snapshotOf, priceOf, extrasOf, feesFor };
