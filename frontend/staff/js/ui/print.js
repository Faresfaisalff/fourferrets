// Printed papers: the contract (Admin), payment receipts and the client's login slip. Same content and layout
// as the first dashboard (frontend/staff/js/app.js@before-staff-switch 4193-4454, 525-541); owner decision: unchanged.
import { html, render, esc } from '../../../js/core/html.js';
import { api } from '../../../js/core/api.js';
import { tr, lang } from '../../../js/core/i18n.js';
import { getUser, IS_NATIVE } from '../../../js/core/session.js';
import { money, date, sep, rarr, arabicAmountWords } from '../../../js/core/format.js';
import { bookingXInfo, travExtras, extrasMoney, loadCatalog, hotelNamesOf } from '../core/booking-money.js';
import { label } from '../../../js/core/lists.js';

const LOGO = '../assets/logo.webp';
const n0 = (n) => (n === null || n === undefined || n === '' || isNaN(n) ? '—' : Number(n).toLocaleString(lang() === 'ar' ? 'ar-EG' : 'en-US', { maximumFractionDigits: 1 }));
const brand = (sub) => html`<div class="pr-brandbox"><div class="pr-brand">Four Ferrets</div><div class="pr-sub">${sub}</div></div><img class="pr-logo" src="${LOGO}" alt="Four Ferrets">`;
const printedOn = () => tr('pr.printedOn').replace('{d}', new Date().toLocaleString(lang() === 'ar' ? 'ar-EG' : 'en-GB')).replace('{u}', '@' + (getUser()?.username || ''));

function sheet() {
  let s = document.getElementById('printSheet');
  if (!s) { s = document.createElement('div'); s.id = 'printSheet'; s.setAttribute('aria-hidden', 'true'); document.body.appendChild(s); }
  return s;
}
// The papers were always printed in Inter: load it only when printing (not for every page view).
function printFont() {
  if (!document.getElementById('prInter')) {
    const l = document.createElement('link');
    l.id = 'prInter'; l.rel = 'stylesheet';
    l.href = 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap';
    document.head.appendChild(l);
  }
  return document.fonts ? Promise.race([document.fonts.load('10pt Inter'), new Promise((ok) => setTimeout(ok, 2000))]) : Promise.resolve();
}
/** Print the sheet once its logo and font have loaded (at most a few seconds). */
async function printSheet(s) {
  const imgs = [...s.querySelectorAll('img')].filter((i) => !i.complete);
  await Promise.all([printFont(), imgs.length ? Promise.race([Promise.all(imgs.map((i) => new Promise((ok) => { i.onload = i.onerror = ok; }))), new Promise((ok) => setTimeout(ok, 3000))]) : null]);
  document.body.classList.add('is-printing');
  const done = () => { document.body.classList.remove('is-printing'); s.innerHTML = ''; s.removeAttribute('dir'); s.removeAttribute('lang'); window.removeEventListener('afterprint', done); };
  // Inside the phone app the app browser ignores window.print(): Android's own print screen is used instead
  // (app/android/.../PrintPlugin.java). It answers when the person printed or cancelled.
  const native = IS_NATIVE && window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.FFPrint;
  if (native) {
    try { await native.print({ name: 'Four Ferrets' }); } finally { done(); }
    return;
  }
  window.addEventListener('afterprint', done);
  window.print();
}

/* global LANG */
/** Run fn with the texts, numbers and dates in Arabic, then go back to the page's language. */
function inArabic(fn) {
  const was = LANG;
  LANG = 'ar'; // eslint-disable-line no-global-assign
  try { return fn(); } finally { LANG = was; } // eslint-disable-line no-global-assign
}

/** One receipt page: who paid, for what, how much, how, and who received it. Always in Arabic (owner's rule):
    pass a function that builds the details, so their texts are made in Arabic too. */
export function printReceipt(details) {
  const s = sheet();
  inArabic(() => drawReceipt(s, details()));
  s.dir = 'rtl'; s.lang = 'ar';
  return printSheet(s);
}
function drawReceipt(s, r) {
  const line = (label, value) => (value ? html`<tr><th>${label}</th><td>${value}</td></tr>` : '');
  render(s, html`<div class="rc">
    <header class="pr-head">${brand(tr('rc.title'))}
      <div class="pr-ids"><div>${tr('pay.receipt')}: <b>${r.receiptNo || '—'}</b></div><div>${tr('pay.date')}: <b>${date(r.date)}</b></div></div></header>
    <div class="rc-amount">${money(r.amount)}</div>
    <div class="rc-words">( ${arabicAmountWords(r.amount)} )</div>
    <table class="pr-kv rc-kv">
      ${line(tr('rc.from'), html`<bdi>${r.client || '—'}</bdi>`)}
      ${line(tr('ct.col.no'), r.contractNo || '')}
      ${line(tr('rc.for'), r.forWhat || '')}
      ${line(tr('rc.instPaid'), r.installments || '')}
      ${line(tr('pay.method'), tr('pay.m.' + (r.method || 'cash')))}
      ${line(tr('rc.left'), r.remaining !== undefined && r.remaining !== null ? money(r.remaining) : '')}
      ${line(tr('rc.by'), r.recordedBy ? '@' + r.recordedBy : '')}
    </table>
    <div class="rc-sign"><span>${tr('rc.signReceiver')}</span><span>${tr('rc.signClient')}</span></div>
    <div class="pr-foot">${printedOn()}</div></div>`);
}

/** A collector's collection sheet (كشف تحصيل), like the paper book: always in Arabic. */
export function printCollectionSheet(sh) {
  const s = sheet();
  inArabic(() => render(s, html`<div class="cs">
    <header class="pr-head">${brand(tr('cs.dept'))}<div class="cs-no">${String(sh.no).padStart(5, '0')}</div></header>
    <h1 class="cs-title">${tr('cs.paper')} — ${label('payMethod', sh.method || 'cash')}</h1>
    <div class="cs-meta"><span>${tr('cs.collector')}: <b><bdi>${sh.collectorName || sh.collector}</bdi></b></span><span>${tr('cs.day')}: <b>${date(sh.day)}</b></span></div>
    <table class="pr-grid cs-grid"><thead><tr><th>${tr('cs.n')}</th><th>${tr('cs.clientNo')}</th><th>${tr('cs.clientName')}</th><th>${tr('cs.amount')}</th><th>${tr('cs.dueDate')}</th><th>${tr('pay.receipt')}</th></tr></thead>
      <tbody>${sh.items.map((i, k) => html`<tr><td>${n0(k + 1)}</td><td dir="ltr">${i.contractNo}</td><td><bdi>${i.clientName || '—'}</bdi></td><td class="pr-num">${money(i.amount)}</td>
        <td>${i.dues && i.dues.length ? i.dues.map((d) => date(d.dueDate)).join('، ') : tr('cpay.k.' + i.kind)}</td>
        <td><span dir="ltr">${i.receiptNo || '—'}</span>${i.manual ? html` <small>(${tr('cs.manual')})</small>` : ''}</td></tr>`)}</tbody></table>
    <div class="cs-foot"><span>${tr('cs.total')}: <b>${money(sh.total)}</b></span><span>${tr('cs.sign')}: ............................</span></div>
    <div class="pr-foot">${printedOn()}</div></div>`));
  s.dir = 'rtl'; s.lang = 'ar';
  return printSheet(s);
}

/* Money voucher (payment order or refund receipt), modern layout; always Arabic. Dates keep Western digits as on the company's paper. */
const ymd = (d) => (d ? String(d).replace(/-/g, '/') : '—');
const egp = (n) => Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const voucher = ({ title, no, kind, facts, person, amount, purpose, signs }) => html`<section class="po">
  <header class="po-head">
    <div class="po-co"><div><b>شركة فورفيرتس للسياحة</b><span>المركز الرئيسي · الخزينة الرئيسية</span></div></div><img class="po-logo" src="${LOGO}" alt="Four Ferrets">
    <div class="po-doc"><h1>${title}</h1>${no ? html`<span class="po-no">رقم <b dir="ltr">${no}</b></span>` : ''}${kind ? html`<span class="po-kind">${kind}</span>` : ''}</div>
  </header>
  <div class="po-facts">${facts.map(([k, v]) => html`<div><span>${k}</span><b dir="ltr">${v}</b></div>`)}</div>
  <div class="po-person"><span>${person[0]}</span><b><bdi>${person[1] || '—'}</bdi></b></div>
  <div class="po-money">
    <div class="po-sum"><b dir="ltr">${egp(amount)}</b><span>ج.م</span></div>
    <div class="po-words">( ${arabicAmountWords(amount)} )</div>
    <div class="po-for">${purpose}</div>
  </div>
  <footer class="po-signs">${signs.map((x) => html`<div><span>${x}</span><i></i></div>`)}</footer>
</section>`;

/** Cash payment orders (أمر دفع نقدية) for a cancelled contract's refund, one per part, two to a page. */
export function printPayOrders({ contractNo, client, issued, parts }) {
  const s = sheet();
  const one = (p) => voucher({ title: 'أمر دفع نقدية', no: p.no,
    facts: [['يُصرف في', ymd(p.date)], ['رقم العقد', contractNo], ['تحريرًا في', ymd(issued)]],
    person: ['اسم العميل', client], amount: p.amount, purpose: 'وذلك قيمة إلغاء عقد', signs: ['يعتمد،،،', 'أمين الخزينة'] });
  const pages = []; for (let i = 0; i < parts.length; i += 2) pages.push(parts.slice(i, i + 2)); // two orders to an A4 sheet
  render(s, html`${pages.map((pg) => html`<div class="po-page">${pg.map(one)}</div>`)}`);
  s.dir = 'rtl'; s.lang = 'ar';
  return printSheet(s);
}

/** Paid-out receipt for one refund part: the client signs that they received it. */
export function printRefundReceipt({ contractNo, client, part, of }) {
  const s = sheet();
  render(s, html`<div class="po-page">${voucher({ title: 'إيصال استلام مبلغ', kind: 'رد قيمة إلغاء عقد',
    facts: [['تاريخ الاستلام', ymd(part.paidDate)], ['رقم العقد', contractNo], ['صرف بمعرفة', part.paidBy || '—']],
    person: ['استلمت أنا', client], amount: part.amount, purpose: `وذلك قيمة الدفعة رقم ( ${part.no} ) من ( ${of} ) من مبلغ رد إلغاء العقد`,
    signs: ['توقيع المستلم', 'توقيع أمين الخزينة'] })}</div>`);
  s.dir = 'rtl'; s.lang = 'ar';
  printSheet(s);
}

/** The whole contract on paper (Admin), with its bookings. */
export async function printContract(c) {
  let bookings = [];
  try { [bookings] = await Promise.all([api('/reservations/by-contract/' + encodeURIComponent(c.contractNo)), loadCatalog()]); } catch (e) { bookings = bookings || []; }
  const comp = c.computed || {}, cl = c.client || {};
  const v = (x) => (x === undefined || x === null || x === '' ? '—' : String(x));
  const rows = (pairs) => html`<table class="pr-kv"><tbody>${pairs.map(([k, val]) => html`<tr><th>${k}</th><td>${val}</td></tr>`)}</tbody></table>`;
  const sec = (title, body) => html`<section class="pr-sec"><h2>${title}</h2>${body}</section>`;
  const yn = (b) => tr(b ? 'ct.yes' : 'ct.no');
  const flags = Object.entries(c.flags || {}).filter(([, on]) => on).map(([k]) => k).join(', ');
  const parts = [];
  parts.push(sec(tr('ct.sec.client'), html`<div class="pr-cols">${rows([
    [tr('ct.f.name'), v(cl.name)], [tr('ct.f.spouse'), v(cl.spouseName)], [tr('ct.f.job'), v(cl.job)],
    [tr('ct.f.nationality'), v(cl.nationality)], [tr('ct.f.idType'), v(cl.idType)], [tr('ct.f.idNumber'), v(cl.idNumber)]])}${rows([
    [tr('ct.f.phones'), (cl.phones || []).length ? html`<span dir="ltr">${cl.phones.join(sep())}</span>` : '—'],
    [tr('ct.f.email'), v(cl.email)], [tr('ct.f.address'), v(cl.address)], [tr('ct.f.area'), v(cl.area)]])}</div>`));
  parts.push(sec(tr('cd.tab.overview'), html`<div class="pr-cols">${rows([
    [tr('ct.f.contractDate'), date(c.contractDate)], [tr('ct.f.pax'), c.pax ? n0(c.pax) : '—'], [tr('ct.f.hotels'), c.hotelsLevel ? '★'.repeat(Math.min(5, c.hotelsLevel)) : '—'],
    [tr('ct.f.end'), date(c.endOfContract)], [tr('ct.f.years'), v(c.yearsOfContract)]])}${rows([
    [tr('ct.f.office'), v(c.office)], [tr('ct.f.csOffice'), v(c.csOffice)], [tr('ct.f.owner'), v(c.accountOwner)], [tr('ct.f.sales'), v(c.team && c.team.sales)]])}</div>`));
  const mon = [[tr('ct.f.type'), v(c.purchaseType ? tr('ct.type.' + c.purchaseType) : '')], [tr('ct.f.price'), money(c.purchasePrice)],
    [tr('ct.f.deposit'), money(c.deposit)], [tr('ct.f.depositCollected'), money(c.depositCollected)],
    [tr('ct.f.totalPaid'), html`<b>${money(comp.totalPaid)}</b> (${n0(comp.paidPercent || 0)}%)`]];
  const inst = c.purchaseType === 'installments' ? [[tr('ct.f.totalInst'), money(comp.totalInstallments)],
    [tr('ct.f.instCollected'), `${money(c.installmentsCollected)} (${n0(c.installmentsPaidCount)} / ${n0(comp.installmentsCount)})`],
    [tr('ct.f.discounts'), money(c.discounts)], [tr('ct.f.balance'), html`<b>${money(comp.installmentsBalance)}</b>`],
    [tr('ct.f.firstDue'), date(c.firstDueDate)], [tr('ct.f.lastDue'), date(comp.lastDueDate)]] : [];
  const schedule = comp.schedule || [];
  parts.push(sec(tr('ct.sec.payments'), html`<div class="pr-cols">${rows(mon)}${inst.length ? rows(inst) : ''}</div>
    ${schedule.length ? html`<h3>${tr('ct.f.schedule')}</h3><table class="pr-grid"><thead><tr><th>#</th><th>${tr('ct.sched.due')}</th><th>${tr('ct.sched.amount')}</th><th>${tr('ct.sched.paid')}</th><th>${tr('ct.sched.state')}</th></tr></thead>
      <tbody>${schedule.map((r) => html`<tr><td>${n0(r.no)}</td><td>${date(r.dueDate)}</td><td>${money(r.amount)}</td><td>${money(r.paid)}</td><td>${tr('ct.state.' + r.state)}</td></tr>`)}</tbody></table>` : ''}`));
  parts.push(sec(tr('ct.sec.nights'), html`<div class="pr-cols">${rows([
    [tr('ct.f.nights'), n0(c.nights)], [tr('ct.f.nightsUsed'), n0(c.nightsUsed)], ...(c.websiteNights ? [[tr('ct.f.websiteNights'), n0(c.websiteNights)]] : []),
    [tr('ct.f.nightsBalance'), html`<b>${n0(comp.nightsBalance)}</b>`], [tr('ct.f.reserved'), n0(c.reservedNights)]])}${rows([
    [tr('ct.f.umrahCount'), n0(c.umrahCount)], [tr('ct.f.umrahStatus'), v(c.umrahStatus ? tr('ct.umrah.' + c.umrahStatus) : '')],
    [tr('ct.f.lastTrip'), c.lastTrip && (c.lastTrip.no || c.lastTrip.date) ? html`${c.lastTrip.no ? html`<bdi dir="ltr">#${c.lastTrip.no}</bdi>${sep()}` : ''}${date(c.lastTrip.date)}` : '—'],
    [tr('ct.f.active'), yn(c.isActive)], [tr('ct.f.flags'), v(flags)]])}</div>`));
  if (c.cancellation) parts.push(sec(tr('ct.sec.cancel'), rows([[tr('ct.f.cancelReason'), v(c.cancellation.reason)], [tr('ct.f.cancelPaid'), money(c.cancellation.totalPaid)],
    [tr('ct.f.cancelFees'), money(c.cancellation.fees)], [tr('ct.f.refunded'), money(c.cancellation.refunded)]])));
  if (c.remarks || c.sheetNotes) parts.push(sec(tr('ct.sec.notes'), html`${c.remarks ? html`<p dir="auto">${c.remarks}</p>` : ''}${c.sheetNotes ? html`<p dir="auto">${c.sheetNotes}</p>` : ''}`));
  if (bookings.length) parts.push(sec(tr('cd.tab.bookings'), html`<table class="pr-grid"><thead><tr>
      <th>${tr('pr.trip')}</th><th>${tr('ct.col.status')}</th><th>${tr('bk.travName')}</th><th>${tr('bk.totalFees')}</th><th>${tr('dr.discount')}</th><th>${tr('pay.due')}</th><th>${tr('pay.paid')}</th><th>${tr('pay.remaining')}</th></tr></thead>
    <tbody>${bookings.map((r) => { const m = extrasMoney(r); return html`<tr>
      <td>${r.destination}<br><small>${date(r.start)} ${rarr()} ${date(r.end)}</small></td><td>${tr('reservation.' + r.status)}</td>
      <td>${(r.travelers || []).length ? (r.travelers || []).map((x, i) => { const ex = travExtras(x).map((k) => bookingXInfo(r, k).name); if (x.extraPerson) ex.push(bookingXInfo(r, 'extraPerson').name);
        return html`${i ? html`<br>` : ''}<bdi>${x.name}</bdi>${x.age && x.age !== 'adult' ? ` [${tr('age.' + x.age)}]` : ''}${ex.length ? html` <small>(${ex.join(', ')})</small>` : ''}`; }) : '—'}</td>
      <td class="pr-num">${money(r.extrasTotal || 0)}</td><td class="pr-num">${r.discountAmount ? '− ' + money(r.discountAmount) : '—'}</td><td class="pr-num">${money(m.due)}</td><td class="pr-num">${money(m.paid)}</td><td class="pr-num"><b>${money(m.remaining)}</b></td></tr>`; })}</tbody></table>`));
  const s = sheet();
  render(s, html`<header class="pr-head">${brand(tr('pr.subtitle'))}
      <div class="pr-ids"><div>${tr('ct.col.no')}: <b>${c.contractNo}</b></div>${c.ref ? html`<div>${tr('ct.refShort')}: <b>${c.ref}</b></div>` : ''}
        <div>${tr('ct.col.status')}: <b>${tr('ct.status.' + (comp.status || 'active'))}</b></div></div></header>
    <h1 class="pr-name"><bdi>${cl.name || '—'}</bdi></h1>${parts}<div class="pr-foot">${printedOn()}</div>`);
  return printSheet(s);
}

/* ---------- the trip program (برنامج الرحلة), the company's paper form; always Arabic ---------- */
// The lines printed on the company's form; a trip's own lines (Trips → Program) replace them.
export const PROGRAM_RULES = [
  'يجب استخراج تصريح سفر لمن هم في سن التجنيد',
  'برجاء الاحتفاظ بنسخة من البرنامج لتقديمها لممثلي خدمة العملاء بالسعودية',
  'لكل فرد وزن مجاني قدره 46 كيلو جرام مقسم على حقيبتين بالإضافة إلى هاند باج صعود للطائرة بحد أقصى 7 كيلو',
  'برجاء التواجد بمطار القاهرة الصالة (      ) قبل السفر بأربع ساعات',
  'الطيران التابع للعميل تكون كافة الانتقالات الداخلية عن طريقه',
  'يجب على المعتمر تحميل تطبيق نسك قبل السفر وذلك لحجز الروضة الشريفة بالمدينة المنورة'
];
export const PROGRAM_REPS = [{ name: 'أحمد عادل', phone: '' }, { name: 'أحمد بركات', phone: '' }];
const ROOM = ['فردية', 'ثنائية', 'ثلاثية', 'رباعية', 'خماسية', 'سداسية'];
const dmy = (d) => (d ? String(d).slice(0, 10).split('-').reverse().join('/') : '');
const plusDays = (d, n) => { const x = new Date(d + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + Number(n || 0)); return x.toISOString().slice(0, 10); };

/** What the program prints for one booking on a trip: the client's part from the booking, the rest from the trip. */
export function programFor(r, trip) {
  const t = trip || {}, p = t.program || {}, h = hotelNamesOf(r);
  // Hotels: the booking's own (typed on the reservation), else the trip's. Madinah starts when Makkah ends unless the trip says.
  const stay = (c, start) => { const x = t[c] || {}; return { hotel: h[c].join(' / ') || x.hotel || '', from: x.from || start || '', nights: Number(x.nights) || 0 }; };
  const makkah = stay('makkah', String(r.start || '').slice(0, 10));
  const plan = (r.roomPlan && (r.roomPlan.makkah || r.roomPlan.madinah)) || [];
  const room = r.room && r.room.roomId ? 'مشتركة' : plan.map((n, i) => (n ? (n > 1 ? `${n} × ` : '') + (ROOM[i] || `${i + 1} أسرّة`) : '')).filter(Boolean).join('، ');
  const meals = inArabic(() => ['breakfast', 'lunch', 'dinner'].filter((k) => (r.travelers || []).some((x) => travExtras(x).includes(k))).map((k) => bookingXInfo(r, k).name));
  return { contractNo: r.contractNo, client: r.clientName, persons: (r.travelers || []).length || r.seats || 1, room, meals: meals.join(' و') || 'لا يوجد',
    start: r.start, end: r.end, airline: t.airline || '', makkah, madinah: stay('madinah', makkah.from && makkah.nights ? plusDays(makkah.from, makkah.nights) : ''),
    rules: (p.rules || []).length ? p.rules : PROGRAM_RULES, reps: (p.reps || []).length ? p.reps : PROGRAM_REPS, notes: p.notes || '' };
}
/** The program page. f = programFor(...) with the stays and flights checked at the desk: makkah / madinah { hotel, from, nights },
    go / back { airport, date, no, time }; printedAt = when it was first printed (reopened from the trip follow-up). */
export function programHtml(f) {
  const box = (v, ltr) => html`<span class="tp-box" ${ltr ? html`dir="ltr"` : ''}>${v || ''}</span>`;
  const flight = (lead, place, x) => html`<tr><th>${lead}</th><td>${box(place)}</td><th>يوم</th><td>${box(dmy(x.date), 1)}</td><th>رحلة رقم</th><td>${box(x.no, 1)}</td><th>الساعة</th><td>${box(x.time, 1)}</td></tr>`;
  const stay = (lead, x, end) => html`<tr><th>${lead}</th><td>${box(x.hotel)}</td><th>في الفترة من</th><td>${box(dmy(x.from), 1)}</td><th>إلى</th><td colspan="3">${box(dmy(end), 1)}</td></tr>`;
  // the last day: check-in + nights; with no nights, Makkah ends when Madinah starts and Madinah on the return day
  const last = (x, fallback) => (x.from && x.nights ? plusDays(x.from, x.nights) : fallback || '');
  return inArabic(() => html`<div class="tp">
    <header class="pr-head">${brand('شركة فور فيرتس للسياحة')}<div class="pr-ids"><div>التاريخ: <b dir="ltr">${dmy((f.printedAt ? new Date(f.printedAt) : new Date()).toLocaleDateString('en-CA'))}</b></div><div>رقم العقد: <b dir="ltr">${f.contractNo || ''}</b></div></div></header>
    <h1 class="tp-title">برنامج الرحلة</h1>
    <h2 class="tp-bar">بيانات العقد</h2>
    <table class="tp-kv"><tr><th>اسم العميل</th><td><bdi>${f.client || ''}</bdi></td><th>نوع الغرفة</th><td>${f.room || '—'}</td></tr>
      <tr><th>عدد الأفراد</th><td>${f.persons}</td><th>وجبات</th><td>${f.meals}</td></tr></table>
    <h2 class="tp-bar">بيانات الرحلة</h2>
    <p class="tp-lead">تتشرف شركة فور فيرتس للسياحة بانضمامكم إلى رحلاتها ويسعدها أن تتشرف بخدمتكم في الفوج الذي يبدأ سفره في <b dir="ltr">${dmy(f.start)}</b> وينتهي في <b dir="ltr">${dmy(f.end)}</b></p>
    <h3 class="tp-h">إرشادات هامة:</h3>
    <table class="tp-rows"><colgroup>${[25, 17, 12, 14, 9, 9, 6, 8].map((w) => html`<col style="width:${w}%">`)}</colgroup>
      ${flight('السفر على خطوط', f.airline, f.go)}${stay('التسكين بمكة المكرمة فندق', f.makkah, last(f.makkah, f.madinah.from))}
      ${stay('التسكين بالمدينة المنورة فندق', f.madinah, last(f.madinah, f.back.date))}${flight('العودة من مطار', f.back.airport, f.back)}</table>
    <h3 class="tp-h">لراحتكم يجب اتباع التعليمات التالية:</h3>
    <ul class="tp-rules">${f.rules.map((x) => html`<li>${x}</li>`)}</ul>
    <h2 class="tp-bar">أرقام ممثلي خدمة العملاء بالسعودية</h2>
    <p class="tp-reps">${f.reps.map((x) => html`<span>أ/ ${x.name || ''} ( <b dir="ltr">${x.phone || ''}</b> )</span>`)}</p>
    <p class="tp-notes">ملاحظات: ${f.notes ? html`<span dir="auto">${f.notes}</span>` : html`<i></i><i></i>`}</p>
    <div class="tp-sign"><div><p>اسم العميل: <bdi>${f.client || ''}</bdi></p><p>التوقيع: ............................</p></div><div><p>ممثل خدمة العملاء</p><p>............................</p></div></div>
    <div class="pr-foot">${printedOn()}</div></div>`);
}
/** Print the program (see programHtml). */
export function printProgram(f) {
  const s = sheet();
  render(s, programHtml(f));
  s.dir = 'rtl'; s.lang = 'ar';
  return printSheet(s);
}

/** Any page on paper with the letterhead: a title, a line about what it shows, and the body (reports). */
export function printPage(title, subtitle, body) {
  const s = sheet();
  render(s, html`<header class="pr-head">${brand(title)}<div class="pr-ids"><div>${subtitle}</div></div></header>${body}<div class="pr-foot">${printedOn()}</div>`);
  return printSheet(s);
}

/** The client's login slip (username and temporary password), in its own small window. */
export function printLoginSlip(r, name) {
  // The phone app can't open a second window: there the slip goes through the app's print screen like a receipt.
  if (IS_NATIVE) {
    const s = sheet();
    render(s, html`<div class="slip" dir="rtl" lang="ar"><header class="pr-head">${brand('بيانات الدخول')}<div class="pr-ids"><div><bdi>${name || ''}</bdi>${sep()}عقد ${r.contractNo}</div></div></header>
      <table class="pr-kv"><tbody><tr><th>الموقع</th><td dir="ltr">https://fourferrets.net</td></tr><tr><th>اسم المستخدم</th><td dir="ltr"><b>${r.username}</b></td></tr>
      <tr><th>كلمة المرور المؤقتة</th><td dir="ltr"><b>${r.password}</b></td></tr></tbody></table>
      <p>عند أول دخول سيُطلب منك اختيار اسم مستخدم وكلمة مرور جديدين.</p><div class="pr-foot">${printedOn()}</div></div>`);
    return printSheet(s);
  }
  const w = window.open('', '_blank', 'width=480,height=560');
  if (!w) return;
  w.document.write(`<!doctype html><html dir="rtl" lang="ar"><head><meta charset="utf-8"><title>Four Ferrets</title>
    <style>body{font-family:Arial,sans-serif;padding:24px;color:#181410}h2{margin:0 0 4px}.box{border:1px dashed #999;border-radius:8px;padding:16px;margin:16px 0}
    .row{display:flex;justify-content:space-between;margin:8px 0;font-size:16px}code{font-size:20px;font-weight:bold;letter-spacing:1px}</style></head><body>
    <div style="text-align:center;margin-bottom:6px"><img src="${esc(new URL(LOGO, location.href).href)}" alt="" style="height:56px;width:auto;display:block;margin:0 auto 6px"><h2 style="margin:0">Four Ferrets</h2></div><div style="text-align:center">${esc(name || '')}${esc(sep())}عقد ${esc(r.contractNo)}</div>
    <div class="box"><div class="row"><span>الموقع</span><span dir="ltr">${esc(location.origin)}</span></div>
    <div class="row"><span>اسم المستخدم</span><code dir="ltr">${esc(r.username)}</code></div>
    <div class="row"><span>كلمة المرور المؤقتة</span><code dir="ltr">${esc(r.password)}</code></div></div>
    <p>عند أول دخول سيُطلب منك اختيار اسم مستخدم وكلمة مرور جديدين.</p></body></html>`);
  w.document.close();
  // Printed from here, not by a script inside the slip: the site's rules don't let in-page scripts run.
  if (w.document.readyState === 'complete') w.print(); else w.addEventListener('load', () => w.print(), { once: true });
}
