// Every website text exists in both English and Arabic, and none is left empty.
// Reads each site's text file the way the browser does: the current site (frontend/js/i18n.js) and, during the
// rebuild, the new site (frontend-next/js/i18n.js). After the switch: frontend/js/i18n.js (shared with /staff/).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..', '..');
const FILES = ['frontend/js/i18n.js', 'frontend-next/js/i18n.js'].filter((f) => fs.existsSync(path.join(ROOT, f)));

for (const file of FILES) {
  const src = fs.readFileSync(path.join(ROOT, file), 'utf8');
  const { STRINGS, ABOUT_LIST, LOCATIONS, FAQS } = vm.runInNewContext(src + '\n;({ STRINGS, ABOUT_LIST, LOCATIONS, FAQS })', {});

  test(`${file}: every English text has an Arabic text, and the other way round`, () => {
    const en = Object.keys(STRINGS.en), ar = Object.keys(STRINGS.ar);
    assert.deepEqual(en.filter((k) => !(k in STRINGS.ar)), [], 'missing in Arabic');
    assert.deepEqual(ar.filter((k) => !(k in STRINGS.en)), [], 'missing in English');
  });

  test(`${file}: no text is empty in either language`, () => {
    for (const lang of ['en', 'ar']) {
      const empty = Object.entries(STRINGS[lang]).filter(([, v]) => typeof v === 'string' && !v.trim()).map(([k]) => k);
      assert.deepEqual(empty, [], `empty ${lang} texts`);
    }
  });

  test(`${file}: the About list, branches and FAQ have both languages`, () => {
    const both = (o) => o && String(o.en || '').trim() && String(o.ar || '').trim();
    ABOUT_LIST.forEach((x, i) => assert.ok(both(x), `About item ${i + 1}`));
    LOCATIONS.forEach((l) => { assert.ok(both(l.name), `branch name ${l.name && l.name.en}`); assert.ok(both(l.addr), `branch address ${l.name && l.name.en}`); });
    FAQS.forEach((f, i) => { assert.ok(both(f.q), `FAQ ${i + 1} question`); assert.ok(both(f.a), `FAQ ${i + 1} answer`); });
  });
}
