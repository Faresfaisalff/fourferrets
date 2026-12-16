// Collection sheets (كشف تحصيل): each contract payment goes on the open sheet of whoever recorded it, for that
// day. A printed sheet is closed for good; the next payment that day opens a new one with the next number.
const { todayStr } = require('./contractCalc');

const sheetModel = () => require('../models/CollectionSheet');

async function nextSheetNo() {
  const Setting = require('../models/Setting');
  const s = await Setting.findOneAndUpdate({ key: 'collectionSheetSeq' }, { $inc: { value: 1 } }, { new: true, upsert: true }).lean();
  return s.value;
}

/** The collector's open sheet for today, made if there is none. */
async function openSheet(user) {
  const Sheet = sheetModel(), day = todayStr();
  const found = await Sheet.findOne({ collector: user.username, day, open: true });
  if (found) return found;
  try {
    return await Sheet.create({ no: await nextSheetNo(), collector: user.username, collectorName: user.name, day });
  } catch (e) {
    // shortcut: two payments at the same moment: the other one made the sheet (its number is then skipped).
    if (e.code === 11000) return Sheet.findOne({ collector: user.username, day, open: true });
    throw e;
  }
}

/**
 * The installments (number and due date) a payment paid, from the contract's money before it
 * (computeContract of the contract without this payment).
 */
function duesPaid(before, contract, amount) {
  const rows = before.schedule || [];
  let start = 0;
  const from = (Number(before.installmentsCollected) || 0) + (Number(before.pendingInstallments) || 0) + (Number(contract.discounts) || 0) + (Number(before.downgradeCredit) || 0);
  const to = from + (Number(amount) || 0);
  return rows.filter((r) => { const s = start; start += Number(r.amount) || 0; return s < to - 0.005 && start > from + 0.005; })
    .map((r) => ({ no: r.no, dueDate: r.dueDate }));
}

/** Put one recorded payment on the recorder's sheet (a sheet printed meanwhile is skipped: a new one is used). */
async function addToSheet(user, contractNo, p, dues) {
  const item = { paymentId: p._id, contractNo, kind: p.kind, amount: p.amount, date: p.date, receiptNo: p.receiptNo, manual: !!p.manualReceipt, dues: dues && dues.length ? dues : undefined };
  for (let i = 0; i < 3; i++) {
    const sheet = await openSheet(user);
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
  await Contract.updateMany({ 'payments._id': { $in: ids } }, { $unset: { 'payments.$[p].pending': 1 } }, { arrayFilters: [{ 'p._id': { $in: ids } }] });
}

/** Payments removed (deleted or undone) also leave sheets that were not printed yet; printed paper stays as it is. */
async function dropFromSheets(paymentIds) {
  const ids = (paymentIds || []).filter(Boolean);
  if (ids.length) await sheetModel().updateMany({ open: true, 'items.paymentId': { $in: ids } }, { $pull: { items: { paymentId: { $in: ids } } } });
}

module.exports = { addToSheet, dropFromSheets, duesPaid, settleSheet };
