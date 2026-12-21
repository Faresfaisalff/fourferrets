// A receipt number can only be used once, whatever it was for (booking extras, Hajj, contract installments).

async function receiptUsedBy(receiptNo) {
  const no = String(receiptNo || '').trim();
  if (!no) return null;
  const Reservation = require('../models/Reservation');
  const HajjApplication = require('../models/HajjApplication');
  const Contract = require('../models/Contract');
  const r = await Reservation.findOne({ 'extraPayments.receiptNo': no }).select('contractNo').lean();
  if (r) return `booking on contract ${r.contractNo || '—'}`;
  const h = await HajjApplication.findOne({ 'payments.receiptNo': no }).select('appNo').lean();
  if (h) return `Hajj application ${h.appNo}`;
  const c = await Contract.findOne({ 'payments.receiptNo': no }).select('contractNo').lean();
  if (c) return `contract ${c.contractNo}`;
  // Free: hold it for a moment, so two payments typed with the same number at once can't both be saved
  // (every caller saves straight after this check). A hold older than HOLD_MS belongs to a save that failed.
  return (await holdReceipt(no)) ? null : 'another payment being saved with it right now; try again in a moment';
}

const HOLD_MS = 30 * 1000;
async function holdReceipt(no) {
  const Setting = require('../models/Setting');
  const key = 'receiptHold:' + no;
  // expired holds are of no use (their payment was saved or failed): clear them so they don't pile up
  await Setting.deleteMany({ key: /^receiptHold:/, value: { $lt: Date.now() - HOLD_MS } });
  try {
    await Setting.create({ key, value: Date.now() });
    return true;
  } catch (e) {
    if (e.code !== 11000) throw e;
    // already held: take it over only if that hold is old
    return !!(await Setting.findOneAndUpdate({ key, value: { $lt: Date.now() - HOLD_MS } }, { $set: { value: Date.now() } }));
  }
}

/**
 * The next installment receipt number for a payment year: "1-2027", "2-2027"... (starts again at 1 each year).
 * One counter per year in Settings, moved on atomically, so two staff saving at once never get the same number.
 * The first time a year is used, it starts after the highest such number already on a contract.
 */
async function nextInstallmentReceipt(year) {
  const Setting = require('../models/Setting');
  const Contract = require('../models/Contract');
  const key = 'receiptSeq:installment:' + year;
  if (!(await Setting.exists({ key }))) {
    const re = new RegExp(`^(\\d+)-${year}$`);
    const rows = await Contract.find({ 'payments.receiptNo': re }).select('payments.receiptNo').lean();
    let max = 0;
    for (const c of rows) for (const p of c.payments || []) { const m = re.exec(p.receiptNo || ''); if (m) max = Math.max(max, +m[1]); }
    await Setting.updateOne({ key }, { $setOnInsert: { value: max } }, { upsert: true }).catch((e) => { if (e.code !== 11000) throw e; });
  }
  for (;;) {
    const s = await Setting.findOneAndUpdate({ key }, { $inc: { value: 1 } }, { new: true }).lean();
    const no = `${s.value}-${year}`;
    if (!(await receiptUsedBy(no))) return no; // a number someone typed by hand earlier is skipped
  }
}

/** A number that was given but not saved goes back, if it is still the last one given (else it stays a gap). */
async function giveBackInstallmentReceipt(no) {
  const m = /^(\d+)-(\d{4})$/.exec(no || '');
  if (m) await require('../models/Setting').updateOne({ key: 'receiptSeq:installment:' + m[2], value: +m[1] }, { $inc: { value: -1 } });
}

module.exports = { receiptUsedBy, nextInstallmentReceipt, giveBackInstallmentReceipt };
