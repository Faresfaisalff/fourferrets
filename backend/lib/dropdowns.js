const Setting = require('../models/Setting');

/**
 * Dropdown lists the Admin can edit (Staff tab → "Dropdown lists").
 * Saved in one setting: { listKey: [{ value, en, ar, hidden }] } in the Admin's order.
 *
 * kinds:
 *  - text:   free words saved as typed on the contract (nationality, ID type...). Add, rename, remove.
 *  - number: whole numbers (min..max). Add, remove, rename the label.
 *  - coded:  the system knows the built-in values; the Admin renames, hides and reorders them,
 *            and may add new ones (allowNew) which get a new code.
 *  - fixed:  like coded, but nothing can be added (the system logic depends on exactly these).
 * An empty en/ar label = the site's default wording.
 */
const DEFS = {
  // card and other are retired (old payments keep them, but they are no longer offered)
  payMethod: { kind: 'coded', allowNew: true, builtIn: ['cash', 'visa', 'transfer', 'instapay', 'vc', 'card', 'other'], retired: ['card', 'other'],
    // options the Admin added earlier under these names are now built in: theirs are hidden (old payments keep them)
    sameAs: ['instapay', 'insta pay', 'إنستاباي', 'انستاباي', 'vodafone cash', 'vc', 'فودافون كاش', 'visa', 'فيزا'] },
  clientType: { kind: 'coded', allowNew: true, builtIn: ['Contract', 'Individual'] },
  purchaseType: { kind: 'fixed', builtIn: ['installments', 'cash'] },
  installmentEvery: { kind: 'number', min: 1, max: 12, builtIn: [1, 3, 6, 12] },
  hotelsLevel: { kind: 'number', min: 1, max: 7, builtIn: [3, 4, 5] },
  nationality: { kind: 'text', builtIn: ['مصري', 'مصرية'] },
  idType: { kind: 'text', builtIn: ['رقم قومي', 'جواز سفر'] },
  delivery: { kind: 'text', builtIn: ['مقر الشركة', 'تسليم في فرع المبيعات', 'العميل'] },
  office: { kind: 'text', builtIn: [] },
  // Hotel names suggested when choosing a booking's / room's hotels (typed in by the Admin).
  hotelMakkah: { kind: 'text', builtIn: [] },
  hotelMadinah: { kind: 'text', builtIn: [] },
  age: { kind: 'fixed', builtIn: ['adult', 'child', 'infant'] },
  roomGender: { kind: 'fixed', builtIn: ['men', 'women'] },
  hajjIdType: { kind: 'fixed', builtIn: ['national', 'passport'] },
  hajjGender: { kind: 'fixed', builtIn: ['male', 'female'] },
  hajjRelation: { kind: 'fixed', builtIn: ['self', 'spouse', 'parent', 'child', 'sibling', 'mahram', 'other'] },
  // Statuses sent to travellers during a trip (Trip follow-up tab). The Admin renames and adds more.
  tripStatus: { kind: 'coded', allowNew: true, builtIn: require('./tripUpdates').STATUS_KEYS }
};
const KEY = 'dropdowns';
const MAX_OPTIONS = 60;
const label = (v) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, 60);

// Read fresh each time (one small document), so a restored backup shows right away.
async function saved() {
  const doc = await Setting.findOne({ key: KEY }).lean();
  return (doc && doc.value && typeof doc.value === 'object') ? doc.value : {};
}

// One list as shown: the saved one, or the built-in values; built-in values never go missing.
function resolve(key, savedList) {
  const def = DEFS[key];
  const retired = def.retired || [];
  const base = def.builtIn.map((v) => ({ value: v, en: '', ar: '', hidden: retired.includes(v) }));
  if (!Array.isArray(savedList)) return base.map((o) => ({ ...o, builtIn: true }));
  const out = savedList.map((o) => ({ value: o.value, en: o.en || '', ar: o.ar || '', hidden: !!o.hidden }));
  if (def.kind === 'coded' || def.kind === 'fixed') {
    for (const b of base) if (!out.some((o) => o.value === b.value)) out.push(b);
  }
  const same = (o) => !def.builtIn.includes(o.value) && (def.sameAs || []).some((n) => [o.en, o.ar].some((l) => String(l || '').trim().toLowerCase() === n));
  return out.map((o) => ({ ...o, hidden: o.hidden || retired.includes(o.value) || same(o), builtIn: def.builtIn.includes(o.value) }));
}

async function getLists() {
  const s = await saved();
  return Object.fromEntries(Object.keys(DEFS).map((k) => [k, resolve(k, s[k])]));
}

/** Check and save one list. Returns { list } or { error }. */
async function setList(key, options, by) {
  const def = DEFS[key];
  if (!def) return { error: 'Unknown list.' };
  if (!Array.isArray(options)) return { error: 'Send the options as a list.' };
  if (options.length > MAX_OPTIONS) return { error: `A list can have at most ${MAX_OPTIONS} options.` };
  const current = resolve(key, (await saved())[key]);
  const out = [];
  const seen = new Set();
  for (const raw of options) {
    const o = raw || {};
    let value;
    const en = label(o.en), ar = label(o.ar);
    if (def.kind === 'text') {
      value = label(o.value);
      if (!value) return { error: 'An option is empty.' };
    } else if (def.kind === 'number') {
      value = Number(o.value);
      if (!Number.isInteger(value) || value < def.min || value > def.max) return { error: `Use whole numbers from ${def.min} to ${def.max}.` };
    } else {
      value = o.value == null || o.value === '' ? null : String(o.value);
      const known = current.some((c) => c.value === value);
      if (value === null || !known) {
        if (def.kind === 'fixed') return { error: 'This list can only be renamed, hidden or reordered.' };
        if (!en && !ar) return { error: 'A new option needs a name.' };
        value = 'c_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); // a new code
      }
    }
    const k = String(value).toLowerCase();
    if (seen.has(k)) return { error: `"${value}" is in the list twice.` };
    seen.add(k);
    out.push({ value, en, ar, hidden: !!o.hidden });
  }
  if (def.kind === 'coded' || def.kind === 'fixed') {
    // Options already used on saved records are hidden, never removed.
    for (const c of current) if (!out.some((o) => o.value === c.value)) return { error: 'Options can be hidden but not removed from this list.' };
  }
  if (def.kind !== 'text' || def.builtIn.length) {
    if (!out.some((o) => !o.hidden)) return { error: 'Keep at least one option showing.' };
  }
  const s = { ...(await saved()), [key]: out };
  await Setting.findOneAndUpdate({ key: KEY }, { $set: { value: s, updatedBy: by } }, { upsert: true });

  return { list: resolve(key, out) };
}

async function resetList(key, by) {
  if (!DEFS[key]) return { error: 'Unknown list.' };
  const s = { ...(await saved()) };
  // Coded lists keep the options added by the Admin (old payments may use them), just hidden.
  if (DEFS[key].kind === 'coded' && Array.isArray(s[key])) {
    const added = s[key].filter((o) => !DEFS[key].builtIn.includes(o.value)).map((o) => ({ ...o, hidden: true }));
    s[key] = added.length ? [...DEFS[key].builtIn.map((v) => ({ value: v, en: '', ar: '', hidden: false })), ...added] : undefined;
  } else delete s[key];
  if (s[key] === undefined) delete s[key];
  await Setting.findOneAndUpdate({ key: KEY }, { $set: { value: s, updatedBy: by } }, { upsert: true });

  return { list: resolve(key, s[key]) };
}

/** Every payment method code (shown or hidden), for checking a payment. */
async function payMethods() {
  return (await getLists()).payMethod.map((o) => o.value);
}
async function validPayMethod(m) {
  const retired = DEFS.payMethod.retired;
  return (await payMethods()).includes(m) && !retired.includes(m) ? m : 'cash';
}

module.exports = { DEFS, getLists, setList, resetList, payMethods, validPayMethod };
