// Numbers, money and dates in the reader's language (ported from the first site's helpers so both
// sites show the same thing). Arabic: Arabic digits, the Arabic decimal sign ٫, Arabic comma separators.
/* global LANG, t */

const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';
export const toArabicDigits = (v) => String(v).replace(/[0-9]/g, (d) => AR_DIGITS[d]);

/** A number as the reader writes it: "4.5" → "٤٫٥" in Arabic. */
export const num = (v) => (LANG === 'ar' ? toArabicDigits(v).replace(/([٠-٩])\.([٠-٩])/g, '$1٫$2') : String(v));

/** "12,500" / "١٢٬٥٠٠": a whole number with thousands separators. */
export const int = (n) => Math.round(Number(n) || 0).toLocaleString(LANG === 'ar' ? 'ar-EG' : 'en-US');

/** "12,500 EGP" / "١٢٬٥٠٠ ج.م" (whole pounds). '—' when empty. */
export function money(n) {
  if (n === null || n === undefined || n === '' || isNaN(n)) return '—';
  return Math.round(Number(n)).toLocaleString(LANG === 'ar' ? 'ar-EG' : 'en-US') + ' ' + t('ct.currency');
}

/** "Jan 3, 2027" / "٣ يناير ٢٠٢٧" from "YYYY-MM-DD". */
export function date(iso, opts = { year: 'numeric', month: 'short', day: 'numeric' }) {
  if (!iso) return '—';
  const d = new Date(String(iso).length === 10 ? iso + 'T00:00:00' : iso);
  if (isNaN(d)) return String(iso);
  const s = d.toLocaleDateString(LANG === 'ar' ? 'ar-EG' : 'en-US', opts);
  return LANG === 'ar' ? toArabicDigits(s) : s;
}

/** The same day in the Hijri (Umm al-Qura) calendar, e.g. "4 Rajab 1448 AH". '' if the browser can't. */
export function hijri(iso) {
  if (!iso || String(iso).length < 10) return '';
  const d = new Date(String(iso).slice(0, 10) + 'T12:00:00');
  if (isNaN(d)) return '';
  try {
    return new Intl.DateTimeFormat(LANG === 'ar' ? 'ar-SA-u-ca-islamic-umalqura-nu-arab' : 'en-u-ca-islamic-umalqura',
      { day: 'numeric', month: 'short', year: 'numeric' }).format(d);
  } catch (e) { return ''; }
}

/** Days from today to a "YYYY-MM-DD" date (negative when past). */
export function daysUntil(iso) {
  const d = new Date(iso + 'T00:00:00');
  return Math.ceil((d - new Date()) / 86400000);
}

/** Between short facts: "9 nights · 40 seats" / Arabic comma (a dot next to Arabic digits reads as ٠). */
export const sep = () => (LANG === 'ar' ? '، ' : ' · ');
/** The arrow from → to, pointing the reading direction. */
export const rarr = () => (LANG === 'ar' ? '←' : '→');

/** Counted words: a string holds forms split by "|" (English one|other; Arabic one|two|few|many|other). */
export function plural(key, n) {
  const forms = t(key).split('|');
  if (forms.length === 1) return forms[0];
  n = Math.abs(Number(n) || 0);
  if (LANG === 'ar') {
    const i = { one: 0, two: 1, few: 2, many: 3, other: 4, zero: 4 }[new Intl.PluralRules('ar').select(n)];
    return forms[Math.min(i, forms.length - 1)];
  }
  return forms[n === 1 ? 0 : 1] || forms[0];
}
/** The right form with the number in it. */
export const count = (key, n) => plural(key, n).replace('{n}', num(n));

/** "9 nights" with the right Arabic form: ليلة واحدة، ليلتان، ٣–١٠ ليالٍ، ١١+ ليلة. */
export function nights(n) {
  n = Number(n) || 0;
  if (LANG !== 'ar') return `${n} ${n === 1 ? 'night' : 'nights'}`;
  const form = new Intl.PluralRules('ar').select(n);
  if (form === 'one') return 'ليلة واحدة';
  if (form === 'two') return 'ليلتان';
  return `${num(n)} ${form === 'few' ? 'ليالٍ' : 'ليلة'}`;
}
