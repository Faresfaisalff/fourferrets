// Chat with customer service, for logged-in clients (inventory 5.3 item 23): /api/me/chat, refreshed every
// 6 seconds while it is open. Opened by the button, or by a notification link (#chat → #/account?chat=1).
import { html, render, $ } from '../core/html.js';
import { tr, lang } from '../core/i18n.js';
import { api } from '../core/api.js';
import { getUser, isClient } from '../core/session.js';
import { icon } from './icons.js';
import { openPanel } from '../motion/motion.js';

let open = false, timer = null, messages = [], sending = false;
const root = () => $('[data-chat-root]');

function view() {
  const u = getUser() || {};
  const time = (at) => new Date(at).toLocaleString(lang() === 'ar' ? 'ar-EG' : 'en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  return html`
    <button type="button" class="fab fab--chat" data-chat-toggle aria-controls="chatPanel" aria-expanded="${String(open)}" aria-label="${tr('nx.acc.chat')}">${icon(open ? 'close' : 'chat')}</button>
    <section class="chat ${open ? '' : 'hidden'}" id="chatPanel" role="dialog" aria-labelledby="chatTitle">
      <div class="chat-head"><h2 id="chatTitle">${tr('dash.chatTitle')}</h2>
        <button type="button" class="icon-btn" data-chat-toggle aria-label="${tr('nx.close')}">${icon('close')}</button></div>
      <div class="chat-thread" aria-live="polite">
        ${messages.length ? messages.map((m) => html`<div class="bubble ${m.sender === 'client' ? 'bubble--me' : 'bubble--them'}" dir="auto">${m.text}<small>${m.sender === 'client' ? '' : `${m.senderName} · `}${time(m.createdAt)}</small></div>`)
          : html`<div class="bubble bubble--them" dir="auto">${tr('widget.greeting').replace('{name}', String(u.name || '').split(' ')[0])}</div>`}
      </div>
      <form class="chat-form" data-chat-form>
        <input name="text" maxlength="4000" required autocomplete="off" placeholder="${tr('dash.chatPlaceholder')}" aria-label="${tr('dash.chatPlaceholder')}">
        <button type="submit" class="btn btn--dark" ${sending ? 'disabled' : ''}>${tr('dash.chatSend')}</button>
      </form>
    </section>`;
}

function draw({ focus = false } = {}) {
  const r = root();
  if (!r) return;
  if (!isClient()) { r.innerHTML = ''; stop(); open = false; return; }
  const typed = $('[name="text"]', r)?.value || '';
  render(r, view());
  const input = $('[name="text"]', r);
  if (input) input.value = typed;
  const thread = $('.chat-thread', r);
  if (thread) thread.scrollTop = thread.scrollHeight;
  if (focus) input?.focus({ preventScroll: true });
}

async function refresh() {
  if (document.hidden || !open) return;
  try { const list = (await api('/me/chat')) || []; if (open && isClient()) { messages = list; draw(); } } catch (e) { /* try again next round */ }
}
const stop = () => { clearInterval(timer); timer = null; };

export function openChat() {
  if (!isClient() || open) return;
  open = true; draw({ focus: true }); openPanel($('#chatPanel'));
  refresh(); stop(); timer = setInterval(refresh, 6000);
}

export function initChat() {
  document.addEventListener('click', (e) => {
    if (!e.target.closest('[data-chat-toggle]')) return;
    if (open) { open = false; stop(); draw(); $('[data-chat-root] .fab')?.focus(); } else openChat();
  });
  document.addEventListener('submit', async (e) => {
    if (!e.target.matches('[data-chat-form]')) return;
    e.preventDefault();
    const text = e.target.text.value.trim();
    if (!text || sending) return;
    sending = true;
    try { await api('/me/chat', { method: 'POST', body: { text } }); e.target.text.value = ''; await refresh(); }
    catch (err) { alert(err.message); }
    sending = false; draw({ focus: true });
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && open) { open = false; stop(); draw(); } });
  window.addEventListener('ff:lang', () => draw());
  // another login (or a logout): never show the previous person's messages
  window.addEventListener('ff:session', () => { messages = []; open = false; stop(); draw(); });
  draw();
}
