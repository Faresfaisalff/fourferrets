// The dashboard inside the phone app (Capacitor; staff-rebuild.md 5.9 item 30), as the first dashboard did
// (frontend/staff/js/app.js@before-staff-switch initNativeApp): status bar colour, the launch screen hidden, the Android back button
// (close what is open first, then go back, then leave the app), and a bar while there is no internet.
import { tr } from '../../../js/core/i18n.js';
import { IS_NATIVE } from '../../../js/core/session.js';

const plugin = (name) => (IS_NATIVE && window.Capacitor.Plugins ? window.Capacitor.Plugins[name] : null);

export function initNative() {
  if (!IS_NATIVE) return;
  document.documentElement.classList.add('is-native');
  const bar = plugin('StatusBar');
  if (bar) {
    try { bar.setStyle({ style: 'LIGHT' }); } catch (e) { /* ignore */ }
    if (window.Capacitor.getPlatform && window.Capacitor.getPlatform() === 'android') { try { bar.setBackgroundColor({ color: '#f3eee1' }); } catch (e) { /* ignore */ } }
  }
  const splash = plugin('SplashScreen');
  if (splash) { try { splash.hide({ fadeOutDuration: 200 }); } catch (e) { /* ignore */ } }
  const app = plugin('App');
  if (app) app.addListener('backButton', () => {
    const dlg = [...document.querySelectorAll('dialog[open]')].pop();
    // a window: like Escape (a form with unsaved changes asks first, by stopping this and asking)
    if (dlg) { const ev = new Event('cancel', { cancelable: true }); dlg.dispatchEvent(ev); if (!ev.defaultPrevented) dlg.close(); return; }
    const menu = document.querySelector('[data-user-menu]:not([hidden]), [data-bell-panel]:not([hidden])');
    if (menu) { menu.hidden = true; return; }
    if (document.documentElement.classList.contains('sx-drawer-open')) { document.documentElement.classList.remove('sx-drawer-open'); return; }
    if (location.hash && location.hash !== '#/' && history.length > 1) { history.back(); return; }
    if (location.hash && location.hash !== '#/') { location.hash = '#/'; return; }
    app.exitApp();
  });
  const off = document.createElement('div');
  off.className = 'sx-offline'; off.setAttribute('role', 'status'); off.hidden = true;
  document.body.appendChild(off);
  const sync = () => { off.textContent = tr('app.offline'); off.hidden = navigator.onLine; };
  addEventListener('online', sync); addEventListener('offline', sync); sync();
}
