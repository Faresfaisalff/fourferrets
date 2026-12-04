// Conversations ("chat"; staff-rebuild.md 5.5 item 19): clients' conversations (the ones waiting for an answer
// first), one thread, reply. Checked every 6 s only while this page is open and the tab is visible.
// #/chat and #/chat/<username>. Same requests as frontend/staff/js/app.js@before-staff-switch 1538-1612.
import { html, render, $, $$ } from '../../../js/core/html.js';
import { api } from '../../../js/core/api.js';
import { tr, lang } from '../../../js/core/i18n.js';
import { date } from '../../../js/core/format.js';
import { icon } from '../../../js/ui/icons.js';
import { busy, errorText, loadError } from '../ui/feedback.js';
import { enterSection, enterItems } from '../motion/staff-motion.js';

export const stay = true;
let main = null, ac = null, cur = null, convos = [], msgs = [], timer = null, lseq = 0, tseq = 0, alive = false;
/** On a phone the list and the open conversation take turns (one column): mark which one shows. */
const sides = () => { const c = main && $('.ch-cols', main); if (c) c.classList.toggle('has-open', !!cur); };

export function mount(el, { params }) {
  main = el; ac = new AbortController(); cur = params.user || null; alive = true; convos = []; msgs = [];
  render(main, html`<div class="sx-page"><header class="sx-head"><h1>${tr('support.conversations')}</h1></header>
    <div class="ch-cols"><aside class="sx-card ch-list" data-ch-list aria-label="${tr('support.conversations')}"></aside>
      <section class="sx-card ch-thread" aria-live="polite"><a class="cl-back" href="#/chat">${icon('arrow', { dir: true })} ${tr('sx.ch.back')}</a><h2 class="sx-h2" data-ch-title>${tr('support.selectConvo')}</h2><div class="ch-msgs" data-ch-msgs></div>
        <form class="ch-form" data-ch-form ${cur ? '' : html`hidden`} novalidate><label class="sr-only" for="chIn">${tr('dash.chatPlaceholder')}</label>
          <textarea id="chIn" name="text" rows="2" maxlength="1000" dir="auto" placeholder="${tr('dash.chatPlaceholder')}" required></textarea>
          <button type="submit" class="btn btn--primary">${tr('sx.ch.send')}</button><p class="form-msg" data-msg></p></form></section></div></div>`);
  enterSection(main);
  sides(); loadList(true); loadThread(true);
  wire();
  timer = setInterval(() => { if (!document.hidden) { loadList(false); if (cur) loadThread(false); } }, 6000);
  const onLang = () => { drawList(); drawThread(false); };
  window.addEventListener('ff:lang', onLang);
  return () => { alive = false; ac.abort(); clearInterval(timer); window.removeEventListener('ff:lang', onLang); };
}
export function update({ params }) {
  cur = params.user || null; msgs = []; sides(); drawList(); $('[data-ch-form]', main).hidden = !cur; loadThread(true);
  if (cur && matchMedia('(max-width:900px)').matches) window.scrollTo(0, 0); // the conversation starts at its top
}

async function loadList(first) {
  const my = ++lseq;
  try { const d = await api('/chat'); if (!alive || my !== lseq) return; convos = d || []; }
  catch (e) { if (alive && my === lseq && first) render($('[data-ch-list]', main), loadError(e)); if (e.status === 403) clearInterval(timer); return; } // access taken away: stop checking
  drawList();
  if (first) enterItems($$('[data-key]', main));
}
function drawList() {
  const box = main && $('[data-ch-list]', main);
  if (!box) return;
  render(box, convos.length ? html`${convos.map((c) => html`<a class="ch-row ${cur === c.username ? 'is-on' : ''} ${c.lastSender === 'client' ? 'is-waiting' : ''}" href="#/chat/${encodeURIComponent(c.username)}" data-key="${c.username}" ${cur === c.username ? html`aria-current="true"` : ''}>
      <b><bdi>${c.clientName}</bdi>${c.lastSender === 'client' ? html` <span class="sx-tag is-red">${tr('sx.ch.waiting')}</span>` : ''}</b>
      <small class="sx-muted" dir="auto">${c.lastSender === 'client' ? '' : '↩ '}${(c.lastText || '').length > 60 ? c.lastText.slice(0, 60) + '…' : c.lastText || ''}</small></a>`)}`
    : html`<p class="hint">${tr('support.noConversations')}</p>`);
}
async function loadThread(first) {
  if (!cur) { drawThread(false); return; }
  const my = ++tseq, who = cur;
  let d;
  try { d = await api('/chat/' + encodeURIComponent(who)); } catch (e) { if (alive && my === tseq && first) render($('[data-ch-msgs]', main), loadError(e)); return; }
  if (!alive || my !== tseq || who !== cur) return; // another conversation was opened meanwhile
  const grew = d.length !== msgs.length;
  msgs = d || [];
  if (first || grew) drawThread(!first);
}
function drawThread(animateLast) {
  const box = main && $('[data-ch-msgs]', main);
  if (!box) return;
  const c = convos.find((x) => x.username === cur);
  $('[data-ch-title]', main).textContent = cur ? (c ? c.clientName : cur) : tr('support.selectConvo');
  if (!cur) { render(box, html`<div class="sx-empty">${icon('chat')}<p>${tr('support.selectConvoHint')}</p></div>`); return; }
  const time = (d) => new Date(d).toLocaleTimeString(lang() === 'ar' ? 'ar-EG' : 'en-GB', { hour: '2-digit', minute: '2-digit' });
  render(box, msgs.length ? html`${msgs.map((m) => html`<div class="ch-msg ${m.sender === 'client' ? 'is-them' : 'is-me'}"><p dir="auto">${m.text}</p>
      <small>${m.sender === 'client' ? '' : html`${m.staffName || m.senderName || ''} · `}${date(String(m.createdAt).slice(0, 10))} ${time(m.createdAt)}</small></div>`)}`
    : html`<p class="hint">${tr('sx.ch.none')}</p>`);
  box.scrollTop = box.scrollHeight;
  if (animateLast && box.lastElementChild) enterItems([box.lastElementChild]);
}
function wire() {
  const on = { signal: ac.signal };
  main.addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target, text = f.text.value.trim(), m = $('[data-msg]', f);
    if (!text || !cur) { f.text.focus(); return; }
    await busy($('button[type="submit"]', f), async () => {
      try { await api('/chat/' + encodeURIComponent(cur), { method: 'POST', body: { text } }); f.text.value = ''; m.textContent = ''; await loadThread(false); loadList(false); }
      catch (x) { m.textContent = errorText(x); m.className = 'form-msg is-error'; }
    });
  }, on);
  // Enter sends, Shift+Enter makes a new line
  main.addEventListener('keydown', (e) => { if (e.target.matches('#chIn') && e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); e.target.form.requestSubmit(); } }, on);
}
