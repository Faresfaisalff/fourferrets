// Computed contract values. Everything here is derived from the stored raw numbers;
// nothing is trusted from the Excel sheet's own formula columns.

// Today as "YYYY-MM-DD" in the server's local time zone.
function todayStr() {
  return new Date().toLocaleDateString('en-CA');
}

// Add months to a "YYYY-MM-DD" date the way Excel's EDATE does
// (the 31st + 1 month becomes the last day of the next month).
function addMonths(dateStr, months) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const total = (m - 1) + months;
  const year = y + Math.floor(total / 12);
  const month = ((total % 12) + 12) % 12; // 0-based
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const day = Math.min(d, lastDay);
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

const n = (v) => (typeof v === 'number' && isFinite(v) ? v : 0);

function planTotals(plan) {
  return (plan || []).reduce(
    (acc, p) => ({ count: acc.count + n(p.count), amount: acc.amount + n(p.count) * n(p.amount) }),
    { count: 0, amount: 0 }
  );
}

/**
 * One row per installment: due date, amount and how much of it is paid.
 * Collected money (plus discounts) is applied to the installments in order.
 */
function buildSchedule(c, today = todayStr()) {
  const every = n(c.installmentEveryMonths);
  if (!c.firstDueDate || !every || !(c.installmentPlan || []).length) return [];

  let credit = n(c.installmentsCollected) + n(c.discounts);
  const rows = [];
  let i = 0;
  for (const part of c.installmentPlan) {
    // at most 600 a part (as the contract form): a bad value in old data can't hang the server
    for (let k = 0; k < Math.min(n(part.count), 600); k++, i++) {
      const amount = n(part.amount);
      const paid = Math.max(0, Math.min(amount, credit));
      credit -= paid;
      const dueDate = addMonths(c.firstDueDate, i * every);
      let state;
      if (paid >= amount) state = 'paid';
      else if (dueDate < today) state = 'overdue'; // the client has the whole due day to pay
      else if (paid > 0) state = 'partial';
      else state = 'upcoming';
      rows.push({ no: i + 1, dueDate, amount, paid, state });
    }
  }
  return rows;
}

/** Money entered on the website, by kind: { deposit, installment, extension, upgrade }, plus installments still
    pending (recorded, waiting for their collection sheet to be printed): those don't count as paid yet. */
function webTotals(c) {
  const out = { deposit: 0, installment: 0, extension: 0, upgrade: 0, pending: 0 };
  (c.payments || []).forEach((p) => { if (p.pending) out.pending += n(p.amount); else if (out[p.kind] !== undefined) out[p.kind] += n(p.amount); });
  return out;
}

/** All computed fields for one contract (plain object or Mongoose doc). */
function computeContract(c0, today = todayStr()) {
  // Imported totals + what was received on the website.
  const web = webTotals(c0);
  // Upgrades raise the price, downgrades lower it (each keeps its difference). What an upgrade adds is owed
  // apart from the installments ("upgrade balance"); what a downgrade takes off, beyond any upgrade balance,
  // counts like a discount on the installments ("downgrade credit"), and past the whole debt it is a refund.
  const priceChange = (c0.upgrades || []).reduce((s, u) => s + n(u.diff), 0);
  const upgradeNet = Math.round((priceChange - web.upgrade) * 100) / 100;
  const upgradeBalance = Math.max(0, upgradeNet), downgradeCredit = Math.max(0, -upgradeNet);
  const c = (web.deposit || web.installment || downgradeCredit)
    ? { ...c0, depositCollected: n(c0.depositCollected) + web.deposit, installmentsCollected: n(c0.installmentsCollected) + web.installment, discounts: n(c0.discounts) + downgradeCredit }
    : c0;
  const plan = planTotals(c.installmentPlan);
  const totalInstallments = plan.amount;
  const installmentsBalance = totalInstallments - n(c.installmentsCollected) - n(c.discounts);
  const totalPaid = n(c.depositCollected) + n(c.installmentsCollected) + web.upgrade;
  const refundDue = downgradeCredit > 0 ? Math.max(0, -installmentsBalance) : 0;
  const price = n(c.purchasePrice);
  const paidPercent = price > 0 ? Math.round((totalPaid / price) * 1000) / 10 : 0;
  // Nights booked on the website count as used straight away. Never below 0 (nights were cut from
  // 10 to 9 per 10 on 2026-11-29, so some contracts had used more than their new total).
  const nightsBalance = Math.max(0, n(c.nights) - n(c.nightsUsed) - n(c.websiteNights));
  const every = n(c.installmentEveryMonths);
  const lastDueDate = c.firstDueDate && every && plan.count
    ? addMonths(c.firstDueDate, (plan.count - 1) * every)
    : null;

  const schedule = buildSchedule(c, today);
  const firstOpen = schedule.find((r) => r.paid < r.amount);
  const overdueRows = schedule.filter((r) => r.state === 'overdue');
  const nextDue = firstOpen
    ? { date: firstOpen.dueDate, amount: firstOpen.amount - firstOpen.paid }
    : null;

  const cancelled = !!((c.flags && c.flags.CXL) || (c.cancellation && Object.keys(c.cancellation).length));
  let status;
  if (c.gift) status = 'gift'; // a gift guest: no contract, no money owed
  else if (cancelled) status = 'cancelled';
  // All the nights are used AND everything is paid: the contract is finished.
  // (Nights used but installments still owed: it stays active and shows a payment alert.)
  else if (n(c.nights) > 0 && nightsBalance <= 0 && installmentsBalance <= 0 && upgradeBalance <= 0) status = 'finished';
  else if (c.endOfContract && c.endOfContract < today) status = 'expired';
  else if (installmentsBalance <= 0 && upgradeBalance <= 0) status = 'paid';
  else status = 'active';

  return {
    depositCollected: n(c.depositCollected),
    installmentsCollected: n(c.installmentsCollected),
    installmentsPaidCount: schedule.length ? schedule.filter((r) => r.state === 'paid').length : n(c.installmentsPaidCount),
    webPaid: web,
    nightsUsedUp: n(c.nights) > 0 && nightsBalance <= 0,
    totalInstallments,
    installmentsCount: plan.count,
    installmentsBalance,
    pendingInstallments: Math.round(web.pending * 100) / 100,
    upgradeBalance,
    downgradeCredit,
    refundDue,
    priceChange,
    totalPaid,
    paidPercent,
    nightsBalance,
    lastDueDate,
    nextDue,
    overdueCount: status === 'cancelled' ? 0 : overdueRows.length,
    overdueAmount: status === 'cancelled' ? 0 : overdueRows.reduce((s, r) => s + r.amount - r.paid, 0),
    status,
    schedule
  };
}

const toPlain = (c) => (c && typeof c.toObject === 'function' ? c.toObject() : { ...c });

/** Staff view: everything, plus computed fields and the generated schedule. */
function toStaffView(c, today) {
  const obj = toPlain(c);
  const computed = computeContract(obj, today);
  // the phone / ID fingerprints are for the server's own lookups only, never sent to staff
  if (obj.client) { obj.client = { ...obj.client }; delete obj.client.phonesFp; delete obj.client.idFp; }
  return { ...obj, computed };
}

// Clients see every installment of their contract (owner's choice).
const CLIENT_SEES_SCHEDULE = true;

/** Client view: no ID numbers, internal staff fields, notes or cancellation internals. */
function toClientView(c, today) {
  const o = toPlain(c);
  const comp = computeContract(o, today);
  return {
    contractNo: o.contractNo,
    contractDate: o.contractDate,
    client: { name: o.client && o.client.name, spouseName: o.client && o.client.spouseName },
    hotelsLevel: o.hotelsLevel,
    pax: o.pax,
    nights: o.nights,
    nightsUsed: n(o.nightsUsed) + n(o.websiteNights),
    umrahCount: o.umrahCount,
    yearsOfContract: o.yearsOfContract,
    endOfContract: o.endOfContract,
    office: o.office,
    purchaseType: o.purchaseType,
    purchasePrice: o.purchasePrice,
    deposit: o.deposit,
    depositCollected: comp.depositCollected,
    installmentsCollected: comp.installmentsCollected,
    extensions: (o.extensions || []).map((e) => ({ fromEnd: e.fromEnd, toEnd: e.toEnd, fee: e.fee, at: e.at })),
    upgrades: (o.upgrades || []).map((u) => ({ type: u.type, from: u.from, to: u.to, diff: u.diff, at: u.at })),
    payments: (o.payments || []).map((p) => ({ kind: p.kind, amount: p.amount, date: p.date, method: p.method, receiptNo: p.receiptNo, pending: p.pending || undefined })),
    discounts: o.discounts,
    installmentEveryMonths: o.installmentEveryMonths,
    lastTrip: o.lastTrip,
    umrahStatus: o.umrahStatus,
    computed: {
      totalInstallments: comp.totalInstallments,
      installmentsCount: comp.installmentsCount,
      installmentsBalance: comp.installmentsBalance,
      upgradeBalance: comp.upgradeBalance,
      refundDue: comp.refundDue,
      totalPaid: comp.totalPaid,
      paidPercent: comp.paidPercent,
      nightsBalance: comp.nightsBalance,
      lastDueDate: comp.lastDueDate,
      nextDue: comp.nextDue,
      overdueCount: comp.overdueCount,
      status: comp.status,
      ...(CLIENT_SEES_SCHEDULE ? { schedule: comp.schedule } : {})
    }
  };
}

/** Normalize an Egyptian mobile number to "01xxxxxxxxx". Returns digits as-is if it can't. */
function normalizePhone(value) {
  let d = String(value == null ? '' : value).replace(/\D/g, '');
  if (!d) return '';
  if (d.startsWith('0020')) d = d.slice(4);
  else if (d.startsWith('20') && d.length === 12) d = d.slice(2);
  if (!d.startsWith('0')) d = '0' + d; // the sheet often drops the leading zero
  return d;
}
const isValidPhone = (p) => /^01\d{9}$/.test(p);

module.exports = {
  webTotals, todayStr, addMonths, planTotals, buildSchedule, computeContract,
  toStaffView, toClientView, normalizePhone, isValidPhone
};
