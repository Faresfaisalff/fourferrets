// Language: the texts live in js/i18n.js (a classic script shared with the staff site), which defines the
// globals LANG, STRINGS, ABOUT_LIST, LOCATIONS, FAQS, t() and loc(). This module wraps them for the new site.
/* global LANG, t, loc, ABOUT_LIST, LOCATIONS, FAQS */

export const lang = () => LANG;
export const isAr = () => LANG === 'ar';
export const tr = (key) => t(key);
export const L = (field) => loc(field);
export const content = () => ({ about: ABOUT_LIST, locations: LOCATIONS, faqs: FAQS });

/** Fill static elements: data-i18n (text), data-i18n-aria (aria-label), data-i18n-placeholder, data-i18n-title. */
export function applyStatic(root = document) {
  root.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
  root.querySelectorAll('[data-i18n-aria]').forEach((el) => el.setAttribute('aria-label', t(el.dataset.i18nAria)));
  root.querySelectorAll('[data-i18n-placeholder]').forEach((el) => el.setAttribute('placeholder', t(el.dataset.i18nPlaceholder)));
  root.querySelectorAll('[data-i18n-title]').forEach((el) => el.setAttribute('title', t(el.dataset.i18nTitle)));
}

/** Switch language: page direction, saved choice (ff_lang, shared with the staff site), static texts, then a
    "ff:lang" event so the open page draws itself again. */
export function setLanguage(next) {
  // eslint-disable-next-line no-global-assign
  LANG = next === 'ar' ? 'ar' : 'en';
  const h = document.documentElement;
  h.lang = LANG;
  h.dir = LANG === 'ar' ? 'rtl' : 'ltr';
  try { localStorage.setItem('ff_lang', LANG); } catch (e) { /* private mode */ }
  document.title = t('site.title') !== 'site.title' ? t('site.title') : document.title;
  applyStatic();
  document.querySelectorAll('[data-lang-btn]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.langBtn === LANG)));
  window.dispatchEvent(new CustomEvent('ff:lang', { detail: LANG }));
}

/** The saved language (Arabic is the default for this site's visitors only when they chose it before). */
export function savedLanguage() {
  try { return localStorage.getItem('ff_lang') === 'ar' ? 'ar' : 'en'; } catch (e) { return 'en'; }
}
