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
  // Only the numbers come from the browser (Umm al-Qura calendar); the month names are ours. The phone app's
  // browser gets the numbers right but puts Gregorian month names and "BC" on them ("Jun 24, 1448 BC").
  try {
    const parts = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { day: 'numeric', month: 'numeric', year: 'numeric' }).formatToParts(d);
    // (a phone may still answer in Arabic-Indic or Persian digits: turn them into 0-9 first)
    const latin = (v) => String(v || '').replace(/[٠-٩]/g, (c) => c.charCodeAt(0) - 0x660).replace(/[۰-۹]/g, (c) => c.charCodeAt(0) - 0x6f0);
    const get = (t) => parseInt(latin((parts.find((p) => p.type === t) || {}).value), 10);
    const day = get('day'), month = get('month'), year = get('year');
    if (!(day >= 1 && day <= 30 && month >= 1 && month <= 12 && year > 1300)) return '';
    const digits = (n) => (LANG === 'ar' ? new Intl.NumberFormat('ar-SA-u-nu-arab', { useGrouping: false }).format(n) : String(n));
    return LANG === 'ar' ? `${digits(day)} ${HIJRI_AR[month - 1]} ${digits(year)} هـ` : `${day} ${HIJRI_EN[month - 1]} ${year} AH`;
  } catch (e) { return ''; }
}
const HIJRI_EN = ['Muharram', 'Safar', 'Rabi I', 'Rabi II', 'Jumada I', 'Jumada II', 'Rajab', 'Shaban', 'Ramadan', 'Shawwal', 'Dhul Qadah', 'Dhul Hijjah'];
const HIJRI_AR = ['محرم', 'صفر', 'ربيع الأول', 'ربيع الآخر', 'جمادى الأولى', 'جمادى الآخرة', 'رجب', 'شعبان', 'رمضان', 'شوال', 'ذو القعدة', 'ذو الحجة'];

/** Days from today to a "YYYY-MM-DD" date (negative when past). */
export function daysUntil(iso) {
  const d = new Date(iso + 'T00:00:00');
  return Math.ceil((d - new Date()) / 86400000);
}

/** Between short facts: "9 nights · 40 seats" / Arabic comma (a dot next to Arabic digits reads as ٠). */
/** Today as YYYY-MM-DD in this device's own time zone (for comparing with trip and payment dates). */
export const today = () => new Date().toLocaleDateString('en-CA');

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

/**
 * An amount in Arabic words, as written on payment orders: 5200 → "خمسة آلاف ومئتان جنيهًا لا غير".
 * Piasters, if any, follow: 10.5 → "عشرة جنيهات وخمسون قرشًا لا غير". Up to 999,999,999.
 */
export function arabicAmountWords(amount) {
  const ONES = ['', 'واحد', 'اثنان', 'ثلاثة', 'أربعة', 'خمسة', 'ستة', 'سبعة', 'ثمانية', 'تسعة', 'عشرة', 'أحد عشر', 'اثنا عشر',
    'ثلاثة عشر', 'أربعة عشر', 'خمسة عشر', 'ستة عشر', 'سبعة عشر', 'ثمانية عشر', 'تسعة عشر'];
  const TENS = ['', '', 'عشرون', 'ثلاثون', 'أربعون', 'خمسون', 'ستون', 'سبعون', 'ثمانون', 'تسعون'];
  const HUNDREDS = ['', 'مائة', 'مئتان', 'ثلاثمائة', 'أربعمائة', 'خمسمائة', 'ستمائة', 'سبعمائة', 'ثمانمائة', 'تسعمائة'];
  const under1000 = (n) => {
    const parts = [];
    if (n >= 100) parts.push(HUNDREDS[Math.floor(n / 100)]);
    const r = n % 100;
    if (r >= 20) parts.push(r % 10 ? `${ONES[r % 10]} و${TENS[Math.floor(r / 10)]}` : TENS[Math.floor(r / 10)]);
    else if (r) parts.push(ONES[r]);
    return parts.join(' و');
  };
  // one, two, 3–10, 11+ of a scale word: ألف / ألفان / آلاف / ألفًا
  const scale = (n, [one, two, few, many]) => {
    if (n === 1) return one;
    if (n === 2) return two;
    if (n <= 10) return `${under1000(n)} ${few}`;
    return `${under1000(n)} ${n % 100 >= 11 ? many : one}`;
  };
  const words = (n) => {
    if (!n) return 'صفر';
    const m = Math.floor(n / 1e6), th = Math.floor((n % 1e6) / 1000), rest = n % 1000;
    const parts = [];
    if (m) parts.push(scale(m, ['مليون', 'مليونان', 'ملايين', 'مليونًا']));
    if (th) parts.push(scale(th, ['ألف', 'ألفان', 'آلاف', 'ألفًا']));
    if (rest) parts.push(under1000(rest));
    return parts.join(' و');
  };
  // the counted noun: 1 جنيه، 2 جنيهان، 3–10 جنيهات، 11–99 جنيهًا، 100s جنيه
  const noun = (n, [one, two, few, many]) => {
    const r = n % 100;
    if (n === 1) return one;
    if (n === 2) return two;
    if (r >= 3 && r <= 10) return few;
    if (r >= 11) return many;
    return one;
  };
  const cents = Math.round(Math.abs(Number(amount) || 0) * 100);
  if (!(cents < 1e11)) return ''; // beyond 999,999,999.99 (or not a number): no words rather than wrong words
  const pounds = Math.floor(cents / 100), pt = cents % 100;
  // 1 and 2 put the noun first (جنيه مصري واحد، جنيهان مصريان), as in Arabic
  const say = (n, forms) => (n === 1 ? `${forms[0]} واحد` : n === 2 ? forms[1] : `${words(n)} ${noun(n, forms)}`);
  let out = say(pounds, ['جنيه مصري', 'جنيهان مصريان', 'جنيهات مصرية', 'جنيهًا مصريًا']);
  if (pt) out += ` و${say(pt, ['قرش', 'قرشان', 'قروش', 'قرشًا'])}`;
  return out + ' فقط لا غير';
}
