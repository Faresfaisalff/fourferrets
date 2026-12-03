// Inbox ("inbox"; staff-rebuild.md 5.5 item 20): messages sent with the website's contact form, newest first.
// Opening it starts the "new messages" count again. Same request as frontend/staff/js/app.js 6525-6535.
import { html, render, $$ } from '../../../js/core/html.js';
import { api } from '../../../js/core/api.js';
import { tr, lang } from '../../../js/core/i18n.js';
import { sep } from '../../../js/core/format.js';
import { icon } from '../../../js/ui/icons.js';
import { markSeen } from '../ui/bell.js';
import { loadError } from '../ui/feedback.js';
import { waBtn } from '../ui/wa.js';
import { enterSection, enterItems } from '../motion/staff-motion.js';

export function mount(main) {
  let list = null, err = null, alive = true;
  const draw = () => {
    render(main, html`<div class="sx-page"><header class="sx-head"><h1>${tr('admin.tabInbox')}</h1></header>
      ${err ? loadError(err) : !list ? html`<div class="sx-sk">${[1, 2, 3].map(() => html`<div class="sx-sk-row"><span class="sk" style="width:60%"></span></div>`)}</div>`
        : list.length ? html`<div class="ib-list">${list.map((m) => html`<article class="sx-card ib-msg" data-key="${m._id || m.createdAt}">
            <header><b><bdi>${m.name}</bdi></b> <span class="sx-muted">${new Date(m.createdAt).toLocaleString(lang() === 'ar' ? 'ar-EG' : 'en-GB')}</span></header>
            <p class="sx-muted"><a href="mailto:${m.email}">${m.email}</a>${m.phone ? html`${sep()}<a href="tel:${m.phone}" dir="ltr">${m.phone}</a> ${waBtn(m.phone, '')}` : ''}</p>
            <p class="ib-text" dir="auto">${m.message}</p></article>`)}</div>`
        : html`<div class="sx-empty">${icon('mail')}<p>${tr('admin.noMessages')}</p></div>`}</div>`);
  };
  const load = () => { err = null; list = null; draw(); api('/messages').then((d) => { list = d || []; }).catch((e) => { err = e; }).then(() => { if (!alive) return; draw(); enterItems($$('[data-key]', main)); if (!err) markSeen('inbox'); }); };
  load(); enterSection(main);
  const ac = new AbortController();
  main.addEventListener('click', (e) => { if (e.target.closest('[data-retry]')) load(); }, { signal: ac.signal });
  window.addEventListener('ff:lang', draw);
  return () => { alive = false; ac.abort(); window.removeEventListener('ff:lang', draw); };
}
