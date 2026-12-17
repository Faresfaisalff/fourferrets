// The "Print program" window (برنامج الرحلة): the stays, flights, hall and customer service are checked here, then the
// paper is printed and kept on the booking (Trip follow-up shows it). Opened from a booking (contract window), or with
// `prev` from Trip follow-up to edit a client's last program: then every box starts as it was printed.
import { html, raw, esc, $ } from '../../../js/core/html.js';
import { api } from '../../../js/core/api.js';
import { tr } from '../../../js/core/i18n.js';
import { num } from '../../../js/core/format.js';
import { openDialog } from './dialog.js';
import { toast, errorText } from './feedback.js';
import { printProgram, programFor, PROGRAM_RULES } from './print.js';

const HALL = /الصالة\s*\(([^)]*)\)/;
// what the paper says for meals (the booking's own meals are added to the list when they are something else)
const MEALS = ['لا يوجد', 'إفطار', 'إفطار وعشاء', 'ثلاث وجبات'];

/** r = the booking ({ _id, contractNo, clientName, start, end, scheduleId, ... }); prev = a kept program to edit. */
export async function programDialog(r, { prev, onSaved } = {}) {
  let trip = {};
  if (!prev) {
    try { trip = ((await api('/schedule?staff=1&all=1')) || []).find((s) => s._id === String(r.scheduleId)); } catch (x) { toast(errorText(x), 'error'); return; }
    if (!trip) { toast(tr('tp.noTrip'), 'error'); return; }
  }
  const was = prev ? prev.data || {} : {};
  const pf = { ...programFor(r, trip), ...was, contractNo: r.contractNo, client: r.clientName };
  const go = was.go || {}, back = was.back || {};
  const hallWas = prev ? (((pf.rules || []).find((x) => HALL.test(x)) || '').match(HALL) || [])[1] : '';
  const row = (k, label, attrs) => html`<div class="field"><label for="tpf-${k}">${label}</label><input id="tpf-${k}" class="input" name="${k}" ${raw(attrs)}></div>`;
  const val = (v) => `value="${esc(v || '')}"`;
  const city = (c) => html`<h3 class="cw-wide">${tr('city.' + c)}</h3>
    ${row(c + 'Hotel', tr('tp.hotel'), `maxlength="120" dir="auto" ${val(pf[c].hotel)}`)}${row(c + 'From', tr('tp.from'), `type="date" ${val(pf[c].from)}`)}${row(c + 'Nights', tr('tp.nights'), `type="number" min="0" max="60" step="1" ${val(pf[c].nights || '')}`)}`;
  const d = openDialog({ title: tr(prev ? 'tp.edit' : 'tp.print'), wide: true, body: html`<form class="cw-form" data-tp-form novalidate>
    ${trip.flight ? html`<p class="hint cw-wide">${tr('sc.flight')}: <span dir="auto">${trip.flight}</span></p>` : ''}
    <h3 class="cw-wide">${tr('tp.go')}</h3>
    ${row('airline', tr('sc.airline'), `maxlength="60" dir="auto" list="tpAir" ${val(pf.airline)}`)}<datalist id="tpAir"><option value="مصر للطيران"></option><option value="السعودية"></option><option value="طيران ناس"></option><option value="النيل للطيران"></option></datalist>
    <div class="field"><label for="tpf-meals">${tr('tp.meals')}</label><select id="tpf-meals" class="input" name="meals">
      ${[...new Set([...MEALS, pf.meals || MEALS[0]])].map((m) => html`<option value="${m}" ${m === (pf.meals || MEALS[0]) ? html`selected` : ''}>${m}</option>`)}</select></div>
    ${row('hall', tr('tp.hall'), `maxlength="20" dir="auto" required ${val((hallWas || '').trim())}`)}
    ${row('goDate', tr('tp.day'), `type="date" ${val(go.date || String(r.start || '').slice(0, 10))}`)}${row('goNo', tr('tp.flightNo'), `maxlength="20" dir="ltr" required ${val(go.no)}`)}${row('goTime', tr('tp.time'), `type="time" ${val(go.time)}`)}
    ${city('makkah')}${city('madinah')}
    <h3 class="cw-wide">${tr('tp.back')}</h3>
    ${row('backFrom', tr('tp.backFrom'), `maxlength="40" dir="auto" ${val(back.airport || 'جدة')}`)}${row('backDate', tr('tp.day'), `type="date" ${val(back.date || String(r.end || '').slice(0, 10))}`)}${row('backNo', tr('tp.flightNo'), `maxlength="20" dir="ltr" ${val(back.no)}`)}${row('backTime', tr('tp.time'), `type="time" ${val(back.time)}`)}
    <h3 class="cw-wide">${tr('tp.reps')}</h3>
    ${pf.reps.map((x, i) => html`${row('rn' + i, tr('tp.repName').replace('{n}', num(i + 1)), `maxlength="60" dir="auto" ${val(x.name)}`)}${row('rp' + i, tr('tp.repPhone').replace('{n}', num(i + 1)), `maxlength="30" dir="ltr" inputmode="tel" ${val(x.phone)}`)}`)}
    <div class="sx-actions cw-wide"><button type="button" class="btn btn--line" data-dlg-close>${tr('ct.cancelEdit')}</button><button type="submit" class="btn btn--primary">${tr('tp.printNow')}</button></div></form>` });
  const f = $('[data-tp-form]', d.el);
  f.goNo.focus();
  // Madinah check-in follows the end of the Makkah stay until it is typed by hand.
  f.madinahFrom.addEventListener('input', () => { f.madinahFrom.dataset.touched = '1'; });
  f.addEventListener('input', (e) => {
    if (!['makkahFrom', 'makkahNights'].includes(e.target.name) || f.madinahFrom.dataset.touched || !f.makkahFrom.value) return;
    const x = new Date(f.makkahFrom.value + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + (Number(f.makkahNights.value) || 0));
    f.madinahFrom.value = x.toISOString().slice(0, 10);
  });
  f.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!f.reportValidity()) return;
    const v = (n) => f[n].value.trim();
    d.close();
    const stay = (c) => ({ hotel: v(c + 'Hotel'), from: v(c + 'From'), nights: Number(v(c + 'Nights')) || 0 });
    const reps = pf.reps.map((x, i) => ({ name: v('rn' + i), phone: v('rp' + i) })).filter((x) => x.name || x.phone);
    // the hall goes into the brackets of the Cairo airport line, الصالة (      ); a trip whose lines have none gets that line added
    const hall = /الصالة\s*\([^)]*\)/, withHall = (x) => x.replace(hall, `الصالة ( ${v('hall')} )`);
    const rules = pf.rules.some((x) => hall.test(x)) ? pf.rules.map(withHall) : [...pf.rules, withHall(PROGRAM_RULES.find((x) => hall.test(x)) || 'برجاء التواجد بمطار القاهرة الصالة () قبل السفر')];
    const prog = { ...pf, rules, meals: v('meals'), airline: v('airline'), reps, makkah: stay('makkah'), madinah: stay('madinah'), go: { date: v('goDate'), no: v('goNo'), time: v('goTime') }, back: { airport: v('backFrom'), date: v('backDate'), no: v('backNo'), time: v('backTime') } };
    // kept on the booking (the client's latest program in Trip follow-up); the paper is printed even if that fails
    const { contractNo, client, printedAt, ...data } = prog;
    api('/reservations/' + encodeURIComponent(r._id) + '/programs', { method: 'POST', body: { data } })
      .then(() => onSaved && onSaved()).catch((x) => toast(tr('tp.notKept') + ' ' + errorText(x), 'error'));
    printProgram(prog);
  });
}
