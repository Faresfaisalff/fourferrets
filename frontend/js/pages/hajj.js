// Hajj (inventory 5.3 item 19), with the first site's rules:
//   #/hajj           seasons, the lottery and direct Hajj, packages (everyone)
//   #/hajj/apply     the application form (clients): up to 10 people; each person's ID papers chosen before
//                    sending (national ID: front, back, photo; passport: passport page, photo); a passport needs
//                    birth date and gender; the first person's mobile is required; terms ticked when the season
//                    has terms; packages by type (direct: only those with enough places); errors shown on the person
//   #/account/hajj   my applications: status, papers (view, upload, remove), money, cancel while nothing is paid
import { html, render, $, $$ } from '../core/html.js';
import { tr, L } from '../core/i18n.js';
import { num, money, date, hijri, count, rarr, sep } from '../core/format.js';
import { api } from '../core/api.js';
import { getUser, isClient } from '../core/session.js';
import { clientOnly } from '../core/auth.js';
import { loadLists, options } from '../core/lists.js';
import { icon } from '../ui/icons.js';
import { pickTile, savedTile, upload, uploadAll, view, okSize } from '../ui/papers.js';
import { frame } from './account.js';
import { page, revealHeads, revealBlocks, shake } from '../motion/motion.js';

const kinds = (p) => (p.idType === 'passport' ? ['passport', 'photo'] : ['idFront', 'idBack', 'photo']);
const pkgName = (p) => (p && (L(p.name || p) || (p.name ? p.name.en || p.name.ar : ''))) || '—';
const newPerson = (relation = 'self') => ({ name: '', idType: 'national', idNumber: '', birthDate: '', gender: '', phone: '', relation, files: {} });
const STATUS_CLS = { registered: 'badge--gold', booked: 'badge--gold', won: 'badge--green', lost: '', cancelled: '' };

/* ---------------- public seasons ---------------- */
function seasonsView(seasons) {
  const signedIn = isClient();
  const go = (s, type) => (signedIn ? `#/hajj/apply?season=${s._id}&type=${type}` : `#/login?next=${encodeURIComponent('/hajj')}`);
  if (!seasons.length) return html`<section class="panel"><p class="empty">${tr('hj.noSeason')}</p></section>`;
  return html`${seasons.map((s) => {
    const l = s.lottery || {}, pk = s.packages || [];
    return html`<div class="hajj-season" style="margin-bottom:48px">
      <div class="hajj-season-title"><span class="badge badge--gold">${tr('hj.season')} ${num(s.year)}</span>${L(s.title) ? html`<h3>${L(s.title)}</h3>` : ''}</div>
      <div class="hajj-ways">
        ${l.enabled ? html`<div class="way way--lottery"><h4>${tr('hj.lottery')}</h4><p>${tr('hj.lotteryText')}</p><ul>
          ${l.opensAt || l.closesAt ? html`<li>${icon('calendar')} <span>${tr('hj.registration')}: ${l.opensAt ? date(l.opensAt) : '…'} ${rarr()} ${l.closesAt ? date(l.closesAt) : '…'}</span></li>` : ''}
          ${l.drawDate ? html`<li>${icon('note')} <span>${tr('hj.drawDate')}: ${date(l.drawDate)} <small>${hijri(l.drawDate)}</small></span></li>` : ''}
          ${l.places ? html`<li>${icon('users')} <span>${count('hj.placesN', l.places)}</span></li>` : ''}
          <li>${icon('card')} <span>${tr('hj.fee')}: ${l.fee ? `${money(l.fee)} ${tr('hj.perPerson')}` : tr('hj.free')}</span></li></ul>
          <span class="badge ${l.open ? 'badge--green' : ''}" style="justify-self:start">${tr(l.open ? 'hj.open' : 'hj.closed')}</span>
          ${l.open && pk.some((p) => p.forLottery) ? html`<a class="btn btn--primary" href="${go(s, 'lottery')}">${signedIn ? tr('hj.enterLottery') : tr('nx.hajj.signIn')}</a>` : ''}</div>` : ''}
        ${s.direct && s.direct.enabled ? html`<div class="way"><h4>${tr('hj.direct')}</h4><p>${tr('hj.directText')}</p>
          ${pk.some((p) => p.forDirect && p.seatsLeft > 0) ? html`<a class="btn btn--line" href="${go(s, 'direct')}">${signedIn ? tr('hj.bookDirect') : tr('nx.hajj.signIn')}</a>` : ''}</div>` : ''}
      </div>
      ${pk.length ? html`<div class="packages">${pk.map((p) => html`<div class="package"><b dir="auto">${pkgName(p)}</b>${p.level ? html`<small>${p.level}</small>` : ''}
        ${L(p.description) ? html`<small dir="auto">${L(p.description)}</small>` : ''}${p.price ? html`<span class="price">${money(p.price)}</span>` : ''}
        <small>${count('hj.seatsLeftN', Math.max(0, p.seatsLeft || 0))}</small></div>`)}</div>` : ''}
    </div>`;
  })}`;
}

/* ---------------- the application form ---------------- */
let f = null; // { season, type, packageId, people, performedBefore, notes, agree, done }
let busy = false; // one application request at a time

function readForm(main) {
  const form = $('[data-hajj]', main);
  if (!form) return;
  const pk = form.querySelector('[name="packageId"]:checked'); if (pk) f.packageId = pk.value;
  $$('[data-person]', main).forEach((row) => {
    const p = f.people[Number(row.dataset.person)];
    $$('[data-p]', row).forEach((el) => { p[el.dataset.p] = el.value; });
  });
  f.performedBefore = !!form.performedBefore?.checked;
  f.notes = form.notes?.value || '';
  f.agree = !!form.agree?.checked;
}

function formView() {
  const s = f.season;
  const n = f.people.length;
  const pk = (s.packages || []).filter((p) => p.active !== false && (f.type === 'lottery' ? p.forLottery : p.forDirect));
  if (!pk.some((p) => p._id === f.packageId)) f.packageId = (pk.find((p) => f.type === 'lottery' || p.seatsLeft >= n) || pk[0] || {})._id || '';
  // direct Hajj: only a package with a place for everyone can be sent
  const pkg = pk.find((p) => p._id === f.packageId && (f.type === 'lottery' || p.seatsLeft >= n));
  const fee = (s.lottery && s.lottery.fee) || 0;
  const terms = L(s.terms);
  const lotteryOn = s.lottery && s.lottery.enabled, directOn = s.direct && s.direct.enabled;
  return html`<div class="flow">
    <div class="flow-trip"><span class="badge badge--gold" style="justify-self:start">${tr('hj.season')} ${num(s.year)}</span><h2>${tr('hj.formTitle')}</h2>
      <div class="journey" aria-hidden="true" style="max-width:320px"><span class="journey-line"></span></div></div>
    <form data-hajj novalidate>
      ${lotteryOn && directOn ? html`<div class="ways" role="group" aria-label="${tr('hj.formTitle')}">
        <button type="button" class="way-pick" data-type="lottery" aria-pressed="${String(f.type === 'lottery')}"><b>${tr('hj.lottery')}</b><small>${tr('hj.lotteryShort')}</small></button>
        <button type="button" class="way-pick" data-type="direct" aria-pressed="${String(f.type === 'direct')}"><b>${tr('hj.direct')}</b><small>${tr('hj.directShort')}</small></button></div>` : ''}
      ${f.type === 'lottery' && !(s.lottery && s.lottery.open) ? html`<p class="notice notice--error" style="margin-top:16px">${tr('hj.closedNote')}</p>` : ''}
      <section class="step" style="margin-top:20px"><div class="step-head"><span class="step-num">${num(1)}</span><h3>${tr('hj.pickPackage')}</h3></div>
        ${pk.length ? html`<div class="pkg-pick">${pk.map((p) => html`<label class="pkg">
          <input type="radio" name="packageId" value="${p._id}" ${p._id === f.packageId ? 'checked' : ''} ${f.type === 'direct' && p.seatsLeft < n ? 'disabled' : ''}>
          <b dir="auto">${pkgName(p)}</b>${p.level ? html`<small>${p.level}</small>` : ''}<span>${money(p.price)} ${tr('hj.perPerson')}</span>
          <small>${count('hj.seatsLeftN', Math.max(0, p.seatsLeft || 0))}</small></label>`)}</div>` : html`<p class="empty">${tr('hj.noPackages')}</p>`}
      </section>
      <section class="step"><div class="step-head"><span class="step-num">${num(2)}</span><div><h3>${tr('hj.people')}</h3><p>${tr('hj.peopleHint')}</p></div></div>
        ${f.people.map((p, i) => html`<div class="person" data-person="${i}">
          <div class="person-head"><b>${tr('hj.personN').replace('{n}', num(i + 1))}</b>${i > 0 ? html`<button type="button" class="btn btn--quiet" data-remove="${i}">${tr('nx.remove')}</button>` : ''}</div>
          <div class="field"><label for="hjN${i}">${tr('hj.fullName')}</label><input id="hjN${i}" data-p="name" maxlength="120" dir="auto" value="${p.name}" placeholder="${tr('hj.fullNamePh')}"></div>
          <div class="form-grid">
            <div class="field"><label for="hjT${i}">${tr('hj.idType')}</label><select id="hjT${i}" data-p="idType" data-redraw>${options('hajjIdType', p.idType).map((o) => html`<option value="${o.value}" ${o.value === p.idType ? 'selected' : ''}>${o.label}</option>`)}</select></div>
            <div class="field"><label for="hjI${i}">${tr(p.idType === 'passport' ? 'hj.passportNo' : 'hj.nationalIdNo')}</label><input id="hjI${i}" data-p="idNumber" maxlength="20" dir="ltr" inputmode="${p.idType === 'passport' ? 'text' : 'numeric'}" value="${p.idNumber}"></div>
            ${p.idType === 'passport' ? html`
              <div class="field"><label for="hjB${i}">${tr('hj.birthDate')}</label><input id="hjB${i}" type="date" data-p="birthDate" value="${p.birthDate}"></div>
              <div class="field"><label for="hjG${i}">${tr('hj.gender')}</label><select id="hjG${i}" data-p="gender"><option value=""></option>${options('hajjGender', p.gender).map((o) => html`<option value="${o.value}" ${o.value === p.gender ? 'selected' : ''}>${o.label}</option>`)}</select></div>` : ''}
            <div class="field"><label for="hjM${i}">${tr('hj.mobile')}${i ? html` <small>(${tr('hj.optional')})</small>` : ''}</label><input id="hjM${i}" data-p="phone" type="tel" inputmode="tel" maxlength="20" dir="ltr" value="${p.phone}"></div>
            <div class="field"><label for="hjR${i}">${tr('hj.relation')}</label><select id="hjR${i}" data-p="relation">${options('hajjRelation', p.relation).map((o) => html`<option value="${o.value}" ${o.value === p.relation ? 'selected' : ''}>${o.label}</option>`)}</select></div>
          </div>
          <div class="papers ${f.missing === i ? 'is-missing' : ''}">${kinds(p).map((k) => pickTile(tr('hj.doc.' + k), p.files[k], html`data-file="${i}:${k}"`))}</div>
        </div>`)}
        ${n < 10 ? html`<button type="button" class="btn btn--line" data-add style="justify-self:start">${icon('users')} ${tr('hj.addPerson')}</button>` : ''}
      </section>
      <section class="step"><div class="step-head"><span class="step-num">${num(3)}</span><h3>${tr('hj.more')}</h3></div>
        <label class="check" style="justify-self:start"><input type="checkbox" name="performedBefore" ${f.performedBefore ? 'checked' : ''}> ${tr('hj.performedBefore')}</label>
        <div class="field"><label for="hjNotes">${tr('nx.book.notes')}</label><textarea id="hjNotes" name="notes" maxlength="500" dir="auto" placeholder="${tr('hj.notesPh')}">${f.notes}</textarea></div>
        ${terms ? html`<div><b>${tr('hj.terms')}</b><div class="terms" dir="auto">${terms}</div></div>
          <label class="check" style="justify-self:start"><input type="checkbox" name="agree" ${f.agree ? 'checked' : ''}> ${tr('hj.agree')}</label>` : ''}
        ${pkg ? html`<div class="summary"><b dir="auto">${pkgName(pkg)}</b><span>${icon('users')} ${num(n)}</span>
          ${f.type === 'lottery' ? html`<span>${tr('hj.feeNow')}: <b>${fee ? money(fee * n) : tr('hj.free')}</b></span><span>${tr('hj.ifWin')}: <b>${money(pkg.price * n)}</b></span>`
            : html`<span>${tr('hj.total')}: <b>${money(pkg.price * n)}</b></span>`}</div>` : ''}
        <div class="flow-actions"><button type="submit" class="btn btn--primary" ${pkg ? '' : 'disabled'}>${tr(f.type === 'lottery' ? 'hj.submitLottery' : 'hj.submitDirect')}</button>
          <a class="btn btn--quiet" href="#/hajj">${tr('nx.cancel')}</a></div>
        <p class="form-msg" role="alert" data-msg></p>
      </section>
    </form></div>`;
}

function doneView(made, up) {
  return html`<div class="flow"><section class="step done"><div class="done-check">${icon('landmark')}</div>
    <h2 style="font-size:var(--fs-xl)">${tr(made.type === 'lottery' ? 'hj.doneLottery' : 'hj.doneDirect')}</h2>
    <p>${tr('hj.doneNo').replace('{n}', made.appNo)}</p>
    <p class="hint">${up.sent ? count('hj.papersSent', up.sent) : tr('hj.papersLater')}</p>
    ${up.failed.length ? html`<p class="notice notice--error">${up.failed.join('\n')}</p>` : ''}
    ${made.due ? html`<p class="hint">${tr('hj.donePay').replace('{n}', money(made.due))}</p>` : ''}
    <a class="btn btn--primary" href="#/account/hajj">${tr('nx.hajj.mine')}</a></section></div>`;
}

async function submit(main, draw) {
  if (busy) return;
  readForm(main);
  const btn = $('[data-hajj] [type="submit"]', main);
  const say = (text, i, field) => {
    const msg = $('[data-hajj] [data-msg]', main); // looked up now: the form may have been drawn again
    msg.className = 'form-msg is-error'; msg.textContent = text; shake(msg);
    if (typeof i === 'number') {
      const row = $(`[data-person="${i}"]`, main);
      const el = row && row.querySelector(`[data-p="${field || 'name'}"]`);
      if (el) { const box = el.closest('.field'); box.classList.add('is-error'); shake(box); el.focus(); }
      else if (row) row.scrollIntoView({ block: 'center' });
    }
  };
  // every person's ID papers must be chosen first
  const missing = f.people.findIndex((p) => kinds(p).some((k) => !p.files[k]));
  if (missing >= 0) { f.missing = missing; draw(); return say(tr('hj.papersRequired').replace('{n}', num(missing + 1)), missing, 'files'); }
  f.missing = -1;
  btn.disabled = true; busy = true;
  try {
    const made = await api('/hajj/apply', { method: 'POST', body: {
      seasonId: f.season._id, type: f.type, packageId: f.packageId,
      applicants: f.people.map(({ files, ...p }) => ({ ...p, name: p.name.trim(), idNumber: p.idNumber.trim() })),
      performedBefore: !!f.performedBefore, notes: (f.notes || '').trim(), agree: !!f.agree
    } });
    btn.textContent = tr('hj.uploading');
    const jobs = [];
    f.people.forEach((p, i) => kinds(p).forEach((k) => { if (p.files[k]) jobs.push({ person: i, kind: k, file: p.files[k], who: p.name, label: tr('hj.doc.' + k) }); }));
    f.done = { made, up: await uploadAll(`/hajj/applications/${encodeURIComponent(made._id)}/documents`, jobs) };
    draw();
  } catch (e) { btn.disabled = false; say(e.message, e.index, e.field); } finally { busy = false; }
}

/* ---------------- my applications ---------------- */
function mineView(mine, seasons) {
  const lottery = seasons.find((s) => s.lottery && s.lottery.open), direct = seasons.find((s) => s.direct && s.direct.enabled);
  return html`
    ${mine.length ? html`<div style="display:grid; gap:20px">${mine.map((a) => html`<section class="panel booking">
      <div class="booking-head"><div><h2>${tr(a.type === 'lottery' ? 'hj.lottery' : 'hj.direct')}${sep()}${num(a.seasonYear || '')}</h2>
        <p class="hint"><span class="ltr">${a.appNo}</span>${sep()}${pkgName(a.packageName)}${sep()}${num(a.persons)}</p></div>
        <span class="badge ${STATUS_CLS[a.status] || ''}">${tr(a.type === 'direct' && a.status === 'registered' ? 'hj.st.waitConfirm' : 'hj.st.' + a.status)}</span></div>
      ${a.status !== 'cancelled' ? html`<p class="hint">${a.docsMissing ? count('hj.papersMissing', a.docsMissing) : tr('hj.papersDone')}</p>
        <div class="travellers">${(a.applicants || []).map((p, i) => html`<div class="traveller"><b dir="auto">${p.name}</b>
          <div class="papers">${kinds(p).map((k) => {
            const d = (a.documents || []).find((x) => x.person === i && x.kind === k);
            return savedTile(tr('hj.doc.' + k), d, { view: d ? html`data-view="${a._id}:${d._id}"` : null, upload: html`data-upload="${a._id}:${i}:${k}"` });
          })}</div></div>`)}</div>` : ''}
      ${a.status === 'won' ? html`<p class="notice notice--ok">${tr('hj.wonNote')}</p>` : a.status === 'lost' ? html`<p class="hint">${tr('hj.lostNote')}</p>` : ''}
      ${a.due ? html`<div class="figures"><div class="figure"><small>${tr('pay.due')}</small><b>${money(a.due)}</b></div><div class="figure"><small>${tr('pay.paid')}</small><b>${money(a.paid)}</b></div>
        <div class="figure"><small>${tr('pay.remaining')}</small><b class="${a.remaining > 0 ? 'is-red' : ''}">${money(a.remaining)}</b></div></div>` : ''}
      ${['registered', 'booked'].includes(a.status) && !a.paid ? html`<button type="button" class="btn btn--line" data-cancel="${a._id}" style="justify-self:start">${tr('hj.cancelMine')}</button>` : ''}
    </section>`)}</div>` : html`<section class="panel"><p class="empty">${tr(seasons.length ? 'hj.noneYet' : 'hj.noSeason')}</p></section>`}
    <div class="flow-actions" style="margin-top:20px">
      ${lottery ? html`<a class="btn btn--primary" href="#/hajj/apply?season=${lottery._id}&type=lottery">${tr('hj.enterLottery')}</a>` : ''}
      ${direct ? html`<a class="btn btn--line" href="#/hajj/apply?season=${direct._id}&type=direct">${tr('hj.bookDirect')}</a>` : ''}
    </div>`;
}

/* ---------------- page life ---------------- */
export async function mount(main, { query }) {
  const path = location.hash.slice(1).split('?')[0];
  const mode = path === '/hajj/apply' ? 'apply' : path === '/account/hajj' ? 'mine' : 'public';
  if (mode !== 'public' && !clientOnly(path)) return;
  let seasons = null, mine = null, err = '', undo = () => {}, open = true;
  f = null;

  const draw = () => {
    if (!open) return; // a request that finished after leaving the page never draws over the next one
    undo();
    const wait = html`<div class="panel"><div class="sk" style="height:160px"></div></div>`;
    if (mode === 'public') {
      render(main, html`<section class="section"><div class="wrap">
        <div class="section-head section-head--split"><h1 style="font-size:var(--fs-2xl)">${tr('hj.heading')}</h1><p>${tr('hj.sub')}</p></div>
        ${seasons === null ? wait : err ? html`<p class="notice notice--error">${err}</p>` : seasonsView(seasons)}</div></section>`);
      undo = page(main, (root) => { revealHeads(root); revealBlocks($$('.way, .package', root)); });
      return;
    }
    const body = seasons === null ? wait : err ? html`<p class="notice notice--error">${err}</p>`
      : mode === 'mine' ? mineView(mine || [], seasons)
      : f && f.done ? doneView(f.done.made, f.done.up)
      : f ? formView() : html`<section class="panel"><p class="empty">${tr('hj.noSeason')}</p></section>`;
    render(main, frame('/hajj', body));
    undo = page(main, (root) => revealBlocks($$('.panel, .step, .flow-trip', root)));
  };
  const load = async () => {
    try {
      const [pub, my] = await Promise.all([api('/hajj/public'), mode === 'mine' ? api('/hajj/mine') : null, loadLists()]);
      seasons = pub || []; mine = my; err = '';
      if (mode === 'apply' && !f) {
        const season = seasons.find((x) => x._id === query.season) || seasons[0];
        const u = getUser() || {};
        f = season ? { season, type: query.type === 'direct' ? 'direct' : 'lottery', packageId: '', people: [{ ...newPerson('self'), name: u.name || '' }], performedBefore: false, notes: '', agree: false, missing: -1 } : null;
        if (f && f.type === 'lottery' && !(season.lottery && season.lottery.enabled)) f.type = 'direct';
      }
    } catch (e) { seasons = []; err = e.message; }
    if (open) draw();
  };
  draw(); load();

  const onClick = async (e) => {
    const t = e.target;
    if (f && !f.done) {
      const type = t.closest('[data-type]'); if (type) { readForm(main); f.type = type.dataset.type; draw(); return; }
      if (t.closest('[data-add]')) { readForm(main); f.people.push(newPerson('spouse')); draw(); return; }
      const rm = t.closest('[data-remove]'); if (rm) { readForm(main); f.people.splice(Number(rm.dataset.remove), 1); draw(); return; }
    }
    const v = t.closest('[data-view]');
    if (v) { const [id, doc] = v.dataset.view.split(':'); view(`/hajj/applications/${encodeURIComponent(id)}/documents/${encodeURIComponent(doc)}`); }
    const c = t.closest('[data-cancel]');
    if (c && confirm(tr('hj.cancelConfirm'))) {
      try { await api('/hajj/mine/' + encodeURIComponent(c.dataset.cancel) + '/cancel', { method: 'PATCH' }); } catch (x) { alert(x.message); }
      load();
    }
  };
  const onChange = async (e) => {
    const t = e.target;
    if (f && !f.done && t.matches('[data-file]')) {
      const [i, k] = t.dataset.file.split(':'); const file = t.files && t.files[0];
      if (!okSize(file)) return;
      readForm(main); f.people[Number(i)].files[k] = file || null; draw(); return;
    }
    if (f && !f.done && t.matches('[data-redraw], [name="packageId"]')) { readForm(main); draw(); return; }
    const up = t.closest('[data-upload]');
    if (up) {
      const file = up.files && up.files[0];
      if (!file || !okSize(file)) return;
      const [id, person, kind] = up.dataset.upload.split(':');
      try { await upload(`/hajj/applications/${encodeURIComponent(id)}/documents`, person, kind, file); } catch (x) { alert(x.message); }
      load();
    }
  };
  const onSubmit = (e) => { if (e.target.matches('[data-hajj]')) { e.preventDefault(); submit(main, draw); } };
  const onLang = () => { if (f && !f.done) readForm(main); draw(); };
  main.addEventListener('click', onClick); main.addEventListener('change', onChange); main.addEventListener('submit', onSubmit);
  window.addEventListener('ff:lang', onLang);
  return () => { open = false; undo(); main.removeEventListener('click', onClick); main.removeEventListener('change', onChange); main.removeEventListener('submit', onSubmit); window.removeEventListener('ff:lang', onLang); };
}
