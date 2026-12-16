// Option lists the Admin can rename, hide and reorder (Staff → Dropdown lists): GET /api/lists.
// Same rules as the first site: the Admin's order, hidden options left out (except the one already chosen),
// the Admin's wording first, else the site's own wording.
/* global t */
import { api } from './api.js';
import { lang } from './i18n.js';
import { count, num } from './format.js';

const DEFAULTS = {
  age: { def: ['adult', 'child', 'infant'], key: (v) => 'age.' + v },
  roomGender: { def: ['men', 'women'], key: (v) => 'rm.g.' + v },
  hajjIdType: { def: ['national', 'passport'], key: (v) => (v === 'passport' ? 'hj.passport' : 'hj.nationalId') },
  hajjGender: { def: ['male', 'female'], key: (v) => 'hj.' + v },
  hajjRelation: { def: ['self', 'spouse', 'parent', 'child', 'sibling', 'mahram', 'other'], key: (v) => 'hj.rel.' + v },
  // contracts (staff dashboard): same lists and wording as the first dashboard (frontend/staff/js/app.js DD_INFO)
  payMethod: { def: ['cash', 'visa', 'transfer', 'instapay', 'vc'], key: (v) => 'pay.m.' + v },
  clientType: { def: ['Contract', 'Individual'], key: (v) => 'ct.clientType.' + String(v).toLowerCase() },
  purchaseType: { def: ['installments', 'cash'], key: (v) => 'ct.type.' + v },
  installmentEvery: { def: [1, 3, 6, 12], text: (v) => count('ct.everyN', v) },
  hotelsLevel: { def: [3, 4, 5], text: (v) => num(v) + '★' },
  nationality: { def: ['مصري', 'مصرية'] },
  idType: { def: ['رقم قومي', 'جواز سفر'] },
  delivery: { def: ['مقر الشركة', 'تسليم في فرع المبيعات', 'العميل'] },
  office: { def: [] },
  hotelMakkah: { def: [] },
  hotelMadinah: { def: [] },
  tripStatus: { def: ['office', 'airport', 'flight', 'arrivedJeddah', 'arrivedMadinahAirport', 'busMakkah', 'hotelMakkah', 'umrah', 'haram', 'ziyaratMakkah', 'rest', 'busMadinah', 'hotelMadinah', 'rawdah', 'uhud', 'quba', 'ziyaratMadinah', 'checkout', 'busAirport', 'flightHome', 'arrivedHome'], key: (v) => 'ts.' + v }
};
let lists = null;

export async function loadLists() {
  if (!lists) lists = await api('/lists').catch(() => ({}));
  return lists;
}

/** The label of one option in the reader's language. */
export function label(key, v) {
  const o = ((lists || {})[key] || []).find((x) => String(x.value) === String(v));
  const own = o && (lang() === 'ar' ? (o.ar || (!o.builtIn && o.en)) : (o.en || (!o.builtIn && o.ar)));
  const d = DEFAULTS[key];
  return own || (d && d.text ? d.text(v) : d && d.key ? t(d.key(v)) : String(v));
}

/** The site's own wording for an option (before any renaming by the Admin), in a language (default: the reader's). */
export function defaultLabel(key, v, inLang) {
  const d = DEFAULTS[key];
  if (d && d.text) return d.text(v);
  if (!d || !d.key) return String(v);
  const k = d.key(v), all = globalThis.STRINGS || {};
  return (all[inLang || lang()] && all[inLang || lang()][k]) || (all.en && all.en[k]) || String(v);
}

/** The values a list offers: the Admin's order without hidden ones (the one already chosen always stays). */
export function values(key, current) {
  const list = (lists || {})[key];
  const vals = Array.isArray(list) ? list.filter((o) => !o.hidden || String(o.value) === String(current)).map((o) => o.value) : (DEFAULTS[key] ? DEFAULTS[key].def.slice() : []);
  if (current != null && current !== '' && !vals.some((v) => String(v) === String(current))) vals.push(current);
  return vals;
}
/** The Admin hid this option. */
export const hidden = (key, v) => ((lists || {})[key] || []).some((o) => o.hidden && String(o.value) === String(v));

/** [{ value, label }] for a select. */
export function options(key, current) {
  return values(key, current).map((value) => ({ value, label: label(key, value) }));
}
