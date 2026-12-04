// Phone / computer notifications on this device (staff with "booking alerts" and the Admin; staff-rebuild.md
// 5.9 item 27). Turned on once per device; phones only allow it on a secure (https) site, and an iPhone only
// once the site is on the Home Screen. Same requests and wording as frontend/staff/js/app.js@before-staff-switch 7697-7790.
import { html, render, $ } from '../../../js/core/html.js';
import { api } from '../../../js/core/api.js';
import { tr, lang } from '../../../js/core/i18n.js';
import { IS_NATIVE } from '../../../js/core/session.js';
import { sep } from '../../../js/core/format.js';
import { icon } from '../../../js/ui/icons.js';
import { bookingAlertsOn } from '../core/perms.js';
import { busy } from './feedback.js';

const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const supported = () => !IS_NATIVE && window.isSecureContext && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const device = () => { const ua = navigator.userAgent;
  const os = /Android/.test(ua) ? 'Android' : isIOS() ? 'iPhone' : /Windows/.test(ua) ? 'Windows' : /Mac/.test(ua) ? 'Mac' : 'Device';
  const br = /Edg\//.test(ua) ? 'Edge' : /SamsungBrowser/.test(ua) ? 'Samsung' : /Firefox/.test(ua) ? 'Firefox' : /Chrome/.test(ua) ? 'Chrome' : /Safari/.test(ua) ? 'Safari' : '';
  return [os, br].filter(Boolean).join(sep()); };
const bytes = (s) => { const raw = atob((s + '='.repeat((4 - (s.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(raw, (c) => c.charCodeAt(0)); };
const current = async () => { if (!supported()) return null; const reg = await navigator.serviceWorker.getRegistration(); return reg ? reg.pushManager.getSubscription() : null; };

/** Draw the box into el (nothing for those without booking alerts). */
export async function pushBox(el, note, isError) {
  if (!el) return;
  if (!bookingAlertsOn()) { render(el, ''); return; }
  let state;
  if (!window.isSecureContext) state = 'needHttps';
  else if (isIOS() && !installed()) state = 'iosInstall';
  else if (!supported()) state = 'unsupported';
  else if (Notification.permission === 'denied') state = 'blocked';
  else state = (await current().catch(() => null)) ? 'on' : 'off';
  if (!el.isConnected) return;
  render(el, html`<div class="sx-card sx-push ${state === 'on' ? 'is-on' : ''}"><div><b>${icon('bell')} ${tr('push.title')}</b><p class="hint">${tr('push.st.' + state)}</p>
      ${note ? html`<p class="form-msg ${isError ? 'is-error' : 'is-ok'}" role="status">${note}</p>` : ''}</div>
    <div class="sx-actions">${state === 'off' ? html`<button type="button" class="btn btn--primary" data-push="on">${tr('push.on')}</button>` : ''}
      ${state === 'on' ? html`<button type="button" class="btn btn--line" data-push="test">${tr('push.test')}</button><button type="button" class="btn btn--line" data-push="off">${tr('push.off')}</button>` : ''}</div></div>`);
  if (!el.dataset.wired) {
    el.dataset.wired = '1';
    el.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-push]'); if (!b) return;
      await busy(b, async () => {
        try {
          if (b.dataset.push === 'on') {
            if (!supported()) throw new Error(tr('push.st.' + (window.isSecureContext ? 'unsupported' : 'needHttps')));
            if ((await Notification.requestPermission()) !== 'granted') throw new Error(tr('push.st.blocked'));
            const reg = await navigator.serviceWorker.register('../sw.js').then(() => navigator.serviceWorker.ready);
            const { key } = await api('/push/key');
            let sub = await reg.pushManager.getSubscription();
            if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(key) });
            await api('/push/subscribe', { method: 'POST', body: { subscription: sub.toJSON(), lang: lang(), device: device() } });
            pushBox(el, tr('push.done'));
          } else if (b.dataset.push === 'off') {
            const sub = await current();
            if (sub) { await api('/push/unsubscribe', { method: 'POST', body: { endpoint: sub.endpoint } }).catch(() => {}); await sub.unsubscribe(); }
            pushBox(el);
          } else { await api('/push/test', { method: 'POST' }); pushBox(el, tr('push.testSent')); }
        } catch (x) { pushBox(el, x.message || tr('push.fail'), true); }
      });
    });
  }
}
