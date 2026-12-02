// Runs before the page paints: Arabic readers get right-to-left at once (no English flash).
(function () {
  try {
    if (localStorage.getItem('ff_lang') === 'ar') {
      document.documentElement.setAttribute('dir', 'rtl');
      document.documentElement.setAttribute('lang', 'ar');
    }
  } catch (e) { /* storage blocked */ }
  // In the phone app or the installed app the logo intro plays first: nothing shows before it.
  var app = (window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform())
    || (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
  var calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (app && !calm) document.documentElement.classList.add('intro-wait');
  setTimeout(function () { document.documentElement.classList.remove('intro-wait'); }, 4000); // never stuck hidden
})();
