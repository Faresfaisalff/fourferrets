// Notifications: everything waiting for this employee, as a list (the bell's panel, full page).
import { html, render, $ } from '../../../js/core/html.js';
import { tr } from '../../../js/core/i18n.js';
import { refresh, drawPanel } from '../ui/bell.js';
import { enterSection } from '../motion/staff-motion.js';
import { pushBox } from '../ui/push.js';

export function mount(main) {
  const list = () => drawPanel($('[data-notif-list]', main), { page: true });
  const draw = (first) => {
    render(main, html`<div class="sx-page"><header class="sx-head"><h1>${tr('sn.notifications')}</h1></header>
      <div data-push-box></div><div class="sx-card sx-bell-page" data-notif-list data-enter></div></div>`);
    list(); pushBox($('[data-push-box]', main));
    if (first) enterSection(main);
  };
  draw(true);
  refresh();
  const onAlerts = () => list();
  const onLang = () => draw(false);
  window.addEventListener('sx:alerts', onAlerts);
  window.addEventListener('ff:lang', onLang);
  return () => { window.removeEventListener('sx:alerts', onAlerts); window.removeEventListener('ff:lang', onLang); };
}
