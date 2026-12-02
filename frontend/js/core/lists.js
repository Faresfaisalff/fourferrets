// Option lists the Admin can rename, hide and reorder (Staff → Dropdown lists): GET /api/lists.
// Same rules as the first site: the Admin's order, hidden options left out (except the one already chosen),
// the Admin's wording first, else the site's own wording.
/* global t */
import { api } from './api.js';
import { lang } from './i18n.js';

const DEFAULTS = {
  age: { def: ['adult', 'child', 'infant'], key: (v) => 'age.' + v },
  roomGender: { def: ['men', 'women'], key: (v) => 'rm.g.' + v },
  hajjIdType: { def: ['national', 'passport'], key: (v) => (v === 'passport' ? 'hj.passport' : 'hj.nationalId') },
  hajjGender: { def: ['male', 'female'], key: (v) => 'hj.' + v },
  hajjRelation: { def: ['self', 'spouse', 'parent', 'child', 'sibling', 'mahram', 'other'], key: (v) => 'hj.rel.' + v }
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
  return own || (d ? t(d.key(v)) : String(v));
}

/** [{ value, label }] for a select. */
export function options(key, current) {
  const list = (lists || {})[key];
  const vals = Array.isArray(list) ? list.filter((o) => !o.hidden || String(o.value) === String(current)).map((o) => o.value) : DEFAULTS[key].def.slice();
  if (current != null && current !== '' && !vals.some((v) => String(v) === String(current))) vals.push(current);
  return vals.map((value) => ({ value, label: label(key, value) }));
}
