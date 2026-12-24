// Collection sheets (كشف تحصيل). Anyone who records contract payments sees their own sheets; the Admin and
// people with the "reports" power see every collector's. Printing closes a sheet (it can be printed again).
const express = require('express');
const CollectionSheet = require('../models/CollectionSheet');
const Contract = require('../models/Contract');
const { requireAuth } = require('../middleware/auth');
const { contractPermsFor } = require('../lib/permissions');
const { todayStr } = require('../lib/contractCalc');
const { wrap } = require('../lib/http');
const { settleSheet } = require('../lib/collectionSheets');

const router = express.Router();
const DATE_RX = /^\d{4}-\d{2}-\d{2}$/;

router.use(requireAuth, wrap(async (req, res, next) => {
  const perms = await contractPermsFor(req.user);
  req.isAdmin = !!perms.admin;
  req.mayEdit = !!(perms.admin || perms.editSheets);
  req.seeAll = !!(req.mayEdit || (perms.reports && (perms.sections || []).includes('payments')));
  if (!req.seeAll && !perms.installments) return res.status(403).json({ error: 'Your account does not record contract payments.' });
  next();
}));

/** A sheet as shown and printed: client names read from the contracts, system receipts first, manual ones last. */
async function view(sheets) {
  const nos = [...new Set(sheets.flatMap((s) => s.items.map((i) => i.contractNo)))];
  const names = new Map((await Contract.find({ contractNo: { $in: nos } }).select('contractNo client.name')).map((c) => [c.contractNo, c.client && c.client.name]));
  return sheets.map((s) => {
    const o = s.toObject();
    const items = o.items.map((i) => ({ ...i, clientName: names.get(i.contractNo) || '' }));
    items.sort((a, b) => (a.manual === b.manual ? new Date(a.at) - new Date(b.at) : a.manual ? 1 : -1));
    return { ...o, items, total: Math.round(items.reduce((t, i) => t + (i.amount || 0), 0) * 100) / 100 };
  });
}

// GET /api/collection-sheets?day=YYYY-MM-DD&collector=username → that day's sheets (and who has sheets that day).
router.get('/', wrap(async (req, res) => {
  const day = DATE_RX.test(req.query.day || '') ? req.query.day : todayStr();
  const filter = { day, $or: [{ open: false }, { 'items.0': { $exists: true } }] }; // an open sheet left empty (its payments removed) is not shown
  if (!req.seeAll) filter.collector = req.user.username;
  else if (req.query.collector) filter.collector = String(req.query.collector);
  const sheets = await CollectionSheet.find(filter).sort({ no: 1 });
  const collectors = req.seeAll ? await CollectionSheet.distinct('collector', { day, $or: filter.$or }) : [req.user.username];
  res.json({ day, collectors, sheets: await view(sheets) });
}));

// POST /api/collection-sheets/:id/print → closes the sheet (the first time) and counts the print.
router.post('/:id/print', wrap(async (req, res) => {
  const sheet = await CollectionSheet.findById(req.params.id).catch(() => null);
  if (!sheet || (sheet.collector !== req.user.username && !req.seeAll)) return res.status(404).json({ error: 'Sheet not found.' });
  if (!sheet.items.length) return res.status(400).json({ error: 'This sheet has no payments.' });
  // Closing a sheet is the collector's (or the Admin's); others may only print it again once closed.
  if (sheet.open && sheet.collector !== req.user.username && !req.isAdmin) return res.status(403).json({ error: 'Only the collector or the Admin can print this sheet first.' });
  const set = { printCount: (sheet.printCount || 0) + 1 };
  if (sheet.open) Object.assign(set, { open: false, printedAt: new Date(), printedBy: req.user.username });
  const updated = await CollectionSheet.findOneAndUpdate({ _id: sheet._id }, { $set: set }, { new: true });
  if (sheet.open) await settleSheet(updated); // its installments are paid now
  if (sheet.open) require('../lib/audit').audit(req, 'collection.print', { target: String(sheet.no), detail: `${sheet.items.length} payments` });
  res.json((await view([updated]))[0]);
}));

// DELETE /api/collection-sheets/:id/items/:paymentId ("editSheets" power) → the payment leaves the sheet and the
// contract (it no longer counts as paid). Works on printed sheets too: print it again for corrected paper.
router.delete('/:id/items/:paymentId', wrap(async (req, res) => {
  if (!req.mayEdit) return res.status(403).json({ error: 'Your account cannot edit collection sheets.' });
  const sheet = await CollectionSheet.findById(req.params.id).catch(() => null);
  const item = sheet && sheet.items.find((i) => String(i.paymentId) === req.params.paymentId);
  if (!item) return res.status(404).json({ error: 'Payment not found on this sheet.' });
  if (item.kind === 'extension') return res.status(400).json({ error: 'This is an extension fee: undo the extension in the contract instead.' });
  // (if the contract no longer has it, it was already removed there: the sheet line is just cleaned up)
  await Contract.updateOne({ contractNo: item.contractNo, 'payments._id': item.paymentId }, { $pull: { payments: { _id: item.paymentId } }, $set: { updatedBy: req.user.username }, $inc: { __v: 1 } });
  const updated = await CollectionSheet.findOneAndUpdate({ _id: sheet._id }, { $pull: { items: { paymentId: item.paymentId } } }, { new: true });
  require('../lib/audit').audit(req, 'collection.remove', { target: String(sheet.no), detail: `${item.contractNo} ${item.amount}` });
  res.json((await view([updated]))[0]);
}));

module.exports = router;
