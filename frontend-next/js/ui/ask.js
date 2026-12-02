// "Ask us" help chatbot for visitors (server: backend/routes/assistant.js). Shown only when the server has it
// switched on and nobody is logged in. The conversation lives only in this page; nothing is saved.
import { html, render, $ } from '../core/html.js';
import { tr } from '../core/i18n.js';
import { api } from '../core/api.js';
import { getUser } from '../core/session.js';
import { icon } from './icons.js';
import { openPanel } from '../motion/motion.js';

let on = false, busy = false, open = false;
const log = []; // [{ role: 'user'|'assistant', text, error? }]
const root = () => $('[data-ask-root]');

function view() {
  return html`
    <button type="button" class="fab fab--ask" data-ask-toggle aria-controls="askPanel" aria-expanded="${String(open)}" aria-label="${tr(open ? 'ask.close' : 'ask.open')}">${icon(open ? 'close' : 'ask')}</button>
    <section class="chat ${open ? '' : 'hidden'}" id="askPanel" role="dialog" aria-labelledby="askTitle">
      <div class="chat-head"><h2 id="askTitle">${tr('ask.title')}</h2>
        <button type="button" class="icon-btn" data-ask-toggle aria-label="${tr('ask.close')}">${icon('close')}</button></div>
      <div class="chat-thread" aria-live="polite">
        <div class="bubble bubble--them" dir="auto">${tr('ask.greeting')}</div>
        ${log.map((m) => html`<div class="bubble ${m.role === 'user' ? 'bubble--me' : 'bubble--them'} ${m.error ? 'bubble--error' : ''}" dir="auto">${m.text}</div>`)}
        ${busy ? html`<div class="bubble bubble--them" aria-label="${tr('ask.thinking')}"><span class="typing"><i></i><i></i><i></i></span></div>` : ''}
      </div>
      <p class="chat-note">${tr('ask.note')}</p>
      <form class="chat-form" data-ask-form>
        <input name="q" maxlength="600" required autocomplete="off" placeholder="${tr('ask.placeholder')}" aria-label="${tr('ask.placeholder')}">
        <button type="submit" class="btn btn--dark" ${busy ? 'disabled' : ''}>${tr('dash.chatSend')}</button>
      </form>
    </section>`;
}

function draw({ focus = false } = {}) {
  const r = root();
  if (!r) return;
  if (!on || getUser()) { r.innerHTML = ''; open = false; return; }
  render(r, view());
  const thread = $('.chat-thread', r);
  if (thread) thread.scrollTop = thread.scrollHeight;
  if (focus) $('[name="q"]', r)?.focus({ preventScroll: true });
}

async function send(text) {
  log.push({ role: 'user', text });
  busy = true; draw();
  try {
    const r = await api('/assistant', { method: 'POST', body: { messages: log.filter((m) => !m.error).slice(-8).map(({ role, text: t }) => ({ role, text: t })) } });
    log.push({ role: 'assistant', text: r.reply });
  } catch (e) {
    log.push({ role: 'assistant', text: e.message || tr('ask.failed'), error: true });
  }
  busy = false; draw({ focus: true });
}

export function initAsk() {
  document.addEventListener('click', (e) => {
    if (!e.target.closest('[data-ask-toggle]')) return;
    open = !open; draw({ focus: open });
    if (open) openPanel($('#askPanel'));
    else $('[data-ask-root] .fab')?.focus();
  });
  document.addEventListener('submit', (e) => {
    if (!e.target.matches('[data-ask-form]')) return;
    e.preventDefault();
    const q = e.target.q.value.trim();
    if (q && !busy) send(q);
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && open) { open = false; draw(); $('[data-ask-root] .fab')?.focus(); } });
  window.addEventListener('ff:lang', () => draw());
  window.addEventListener('ff:session', () => draw());
  api('/assistant').then((r) => { on = !!(r && r.on); draw(); }).catch(() => {});
}
