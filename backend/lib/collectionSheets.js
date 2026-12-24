// Collection sheets (كشف تحصيل): each contract payment goes on the open sheet of whoever recorded it, for that
// day. A printed sheet is closed for good; the next payment that day opens a new one with the next number.
const { todayStr } = require('./contractCalc');

const sheetModel = () => require('../models/CollectionSheet');

async function nextSheetNo() {
  const Setting = require('../models/Setting');
  const s = await Setting.findOneAndUpdate({ key: 'collectionSheetSeq' }, { $inc: { value: 1 } }, { new: true, upsert: true }).lean();
  return s.value;
}

/** The collector's open sheet for today and this payment method, made if there is none. */
async function openSheet(user, method) {
  const Sheet = sheetModel(), day = todayStr();
  const found = await Sheet.findOne({ collector: user.username, day, method, open: true });
  if (found) return found;
  try {
    return await Sheet.create({ no: await nextSheetNo(), collector: user.username, collectorName: user.name, day, method });
  } catch (e) {
    // shortcut: two payments at the same moment: the other one made the sheet (its number is then skipped).
    if (e.code === 11000) return Sheet.findOne({ collector: user.username, day, method, open: true });
    throw e;
  }
}

/**
 * How a payment splits over the installments it pays, from the contract's money before it (computeContract
 * of the contract without this payment): [{ amount, dues: [{ no, dueDate }] }], one part per installment.
 * Money past the schedule (or a contract without one) stays one part with no dues.
 */
function splitByDues(before, contract, amount) {
  const r2 = (v) => Math.round(v * 100) / 100;
  const from = (Number(before.installmentsCollected) || 0) + (Number(before.pendingInstallments) || 0) + (Number(contract.discounts) || 0) + (Number(before.downgradeCredit) || 0);
  const to = from + (Number(amount) || 0);
  const out = [];
  let start = 0;
  for (const r of before.schedule || []) {
    const s = start; start += Number(r.amount) || 0;
    const part = Math.min(start, to) - Math.max(s, from);
    if (part > 0.005) out.push({ amount: r2(part), dues: [{ no: r.no, dueDate: r.dueDate }] });
  }
  if (!out.length) return [{ amount: r2(amount), dues: [] }];
  out[out.length - 1].amount = r2(amount - out.slice(0, -1).reduce((t, x) => t + x.amount, 0)); // rounding and any extra go on the last
  return out;
}
/** The installments (number and due date) a payment paid. */
const duesPaid = (before, contract, amount) => splitByDues(before, contract, amount).flatMap((x) => x.dues);

/** Put one recorded payment on the recorder's sheet (a sheet printed meanwhile is skipped: a new one is used). */
async function addToSheet(user, contractNo, p, dues) {
  const item = { paymentId: p._id, contractNo, kind: p.kind, amount: p.amount, date: p.date, receiptNo: p.receiptNo, manual: !!p.manualReceipt, dues: dues && dues.length ? dues : undefined };
  for (let i = 0; i < 3; i++) {
    const sheet = await openSheet(user, p.method || 'cash');
    const done = await sheetModel().updateOne({ _id: sheet._id, open: true }, { $push: { items: item } });
    if (done.modifiedCount) return;
  }
  throw new Error('The payment was saved, but it could not be put on the collection sheet.');
}

/** A printed sheet's installments stop being pending: they count as paid from now on. */
async function settleSheet(sheet) {
  const ids = sheet.items.filter((i) => i.kind === 'installment').map((i) => i.paymentId).filter(Boolean);
  if (!ids.length) return;
  const Contract = require('../models/Contract');
  await Contract.updateMany({ 'payments._id': { $in: ids } }, { $unset: { 'payments.$[p].pending': 1 }, $inc: { __v: 1 } }, { arrayFilters: [{ 'p._id': { $in: ids } }] });
}

/** Payments removed (deleted or undone) also leave sheets that were not printed yet; printed paper stays as it is. */
async function dropFromSheets(paymentIds) {
  const ids = (paymentIds || []).filter(Boolean);
  if (ids.length) await sheetModel().updateMany({ open: true, 'items.paymentId': { $in: ids } }, { $pull: { items: { paymentId: { $in: ids } } } });
}

module.exports = { addToSheet, dropFromSheets, duesPaid, splitByDues, settleSheet };
