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
  return null;
}

module.exports = { receiptUsedBy };
