// Runs before the page paints: Arabic readers get right-to-left at once, and the folded menu stays folded.
(function () {
  try {
    if (localStorage.getItem('ff_lang') === 'ar') {
      document.documentElement.setAttribute('dir', 'rtl');
      document.documentElement.setAttribute('lang', 'ar');
    }
    if (localStorage.getItem('ff_sx_folded') === '1') document.documentElement.classList.add('sx-folded');
  } catch (e) { /* storage blocked */ }
})();
