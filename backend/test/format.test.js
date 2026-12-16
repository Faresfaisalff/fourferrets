// The new site's number, money and date helpers (frontend-next/js/core/format.js) give the same results
// as the first site's: Arabic digits, the Arabic decimal sign ٫, Arabic plural forms, Hijri dates.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');

const FORMAT = path.join(__dirname, '..', '..', 'frontend', 'js', 'core', 'format.js');
const STRINGS = { en: { 'ct.currency': 'EGP', 'k.seats': '{n} seat left|{n} seats left' },
  ar: { 'ct.currency': 'ج.م', 'k.seats': 'مقعد واحد متبقٍ|مقعدان متبقيان|{n} مقاعد متبقية|{n} مقعدًا متبقيًا|{n} مقعد متبقٍ' } };
globalThis.LANG = 'en';
globalThis.t = (k) => STRINGS[globalThis.LANG][k] || k;
const setLang = (l) => { globalThis.LANG = l; };

if (!fs.existsSync(FORMAT)) {
  test('format helpers (new site not present)', { skip: true }, () => {});
} else {
  let f;
  test.before(async () => { f = await import(pathToFileURL(FORMAT).href); });

  test('numbers: Arabic digits and the Arabic decimal sign', () => {
    setLang('en'); assert.equal(f.num('4.5'), '4.5'); assert.equal(f.num(2011), '2011');
    setLang('ar'); assert.equal(f.num('4.5'), '٤٫٥'); assert.equal(f.num(2011), '٢٠١١');
  });

  test('money in whole pounds with the currency', () => {
    setLang('en'); assert.equal(f.money(12500), '12,500 EGP'); assert.equal(f.money(''), '—');
    setLang('ar'); assert.match(f.money(12500), /^١٢٬?٥٠٠ ج\.م$/);
  });

  test('dates, and the Hijri date of the same day', () => {
    setLang('en'); assert.equal(f.date('2027-01-03'), 'Jan 3, 2027'); assert.equal(f.date(''), '—');
    assert.match(f.hijri('2027-01-03'), /1448/);
    setLang('ar'); assert.match(f.date('2027-01-03'), /٢٠٢٧/); assert.match(f.hijri('2027-01-03'), /١٤٤٨/);
  });

  test('counted words follow Arabic plural rules', () => {
    setLang('en'); assert.equal(f.count('k.seats', 1), '1 seat left'); assert.equal(f.count('k.seats', 8), '8 seats left');
    setLang('ar');
    assert.equal(f.count('k.seats', 1), 'مقعد واحد متبقٍ');
    assert.equal(f.count('k.seats', 2), 'مقعدان متبقيان');
    assert.equal(f.count('k.seats', 8), '٨ مقاعد متبقية');
    assert.equal(f.count('k.seats', 15), '١٥ مقعدًا متبقيًا');
    assert.equal(f.count('k.seats', 300), '٣٠٠ مقعد متبقٍ');
  });

  test('nights and direction marks', () => {
    setLang('en'); assert.equal(f.nights(9), '9 nights'); assert.equal(f.rarr(), '→'); assert.equal(f.sep(), ' · ');
    setLang('ar'); assert.equal(f.nights(1), 'ليلة واحدة'); assert.equal(f.nights(2), 'ليلتان'); assert.equal(f.nights(9), '٩ ليالٍ');
    assert.equal(f.rarr(), '←'); assert.equal(f.sep(), '، ');
  });
}

test('amounts in Arabic words, as on payment orders', async () => {
  const { arabicAmountWords: w } = await import(pathToFileURL(FORMAT).href);
  assert.equal(w(5200), 'خمسة آلاف ومئتان جنيه مصري فقط لا غير');
  assert.equal(w(500), 'خمسمائة جنيه مصري فقط لا غير');
  assert.equal(w(1), 'جنيه مصري واحد فقط لا غير');
  assert.equal(w(2.01), 'جنيهان مصريان وقرش واحد فقط لا غير');
  assert.equal(w(3), 'ثلاثة جنيهات مصرية فقط لا غير');
  assert.equal(w(15), 'خمسة عشر جنيهًا مصريًا فقط لا غير');
  assert.equal(w(21), 'واحد وعشرون جنيهًا مصريًا فقط لا غير');
  assert.equal(w(1000), 'ألف جنيه مصري فقط لا غير');
  assert.equal(w(2000), 'ألفان جنيه مصري فقط لا غير');
  assert.equal(w(12500), 'اثنا عشر ألفًا وخمسمائة جنيه مصري فقط لا غير');
  assert.equal(w(250000), 'مئتان وخمسون ألفًا جنيه مصري فقط لا غير');
  assert.equal(w(1234567), 'مليون ومئتان وأربعة وثلاثون ألفًا وخمسمائة وسبعة وستون جنيهًا مصريًا فقط لا غير');
  assert.equal(w(10.5), 'عشرة جنيهات مصرية وخمسون قرشًا فقط لا غير');
});
