// Papers for each traveller on a trip booking: a 4x6 photo (white background) and the passport page.
//  - The client who owns the booking can upload, view and remove them (until the trip departs).
//  - Staff who book trips can upload; viewing needs the "ID number" section (or the Admin).

const express = require('express');
const mongoose = require('mongoose');
const Reservation = require('../models/Reservation');
const Contract = require('../models/Contract');
const { requireAuth } = require('../middleware/auth');
const { contractPermsFor } = require('../lib/permissions');
const docs = require('../lib/privateDocs');

const router = express.Router();
const { wrap } = require('../lib/http');
const AREA = 'bookings';
const KINDS = ['photo', 'passport'];
const today = () => new Date().toLocaleDateString('en-CA');

const docList = (r) => (r.documents || []).map((d) => ({ _id: d._id, person: d.person, kind: d.kind, mime: d.mime, size: d.size, uploadedAt: d.uploadedAt }));
/** How many papers are still missing (2 per traveller). */
const missingOf = (r) => (r.travelers || []).reduce((s, t, i) => s + KINDS.filter((k) => !(r.documents || []).some((d) => d.person === i && d.kind === k)).length, 0);

/** The booking if this person may see ('view') or change ('edit') its papers. */
async function bookingFor(req, id, mode) {
  if (!mongoose.isValidObjectId(id)) return null;
  const r = await Reservation.findById(id);
  if (!r) return null;
  if (req.user.role === 'client') {
    // on a contract, only the account the contract is linked to NOW counts (not one it was unlinked from)
    if (!r.contractNo && r.username === req.user.username) return r;
    if (r.contractNo && await Contract.exists({ contractNo: r.contractNo, username: req.user.username })) return r;
    return null;
  }
  const p = await contractPermsFor(req.user);
  if (p.admin) return r;
  if (mode === 'edit') return p.reserve ? r : null;
  return (p.reserve || p.bookings) && p.sections.includes('idNumber') ? r : null;
}

router.use(requireAuth);

// GET /api/booking-docs/:id → the list (no files)
router.get('/:id', wrap(async (req, res) => {
  const r = await bookingFor(req, req.params.id, 'view');
  if (!r) return res.status(404).json({ error: 'Booking not found.' });
  res.json({ documents: docList(r), missing: missingOf(r) });
}));

// POST /api/booking-docs/:id (multipart: file, person, kind)
// Who may change these papers is checked before the upload is read; one upload at a time per booking.
router.post('/:id', wrap(async (req, res, next) => {
  if (!(await bookingFor(req, req.params.id, 'edit'))) return res.status(404).json({ error: 'Booking not found.' });
  next();
}), docs.singleFile, wrap((req, res) => require('../lib/http').oneAtATimeFor('booking-docs:' + req.params.id, async () => {
  const r = await bookingFor(req, req.params.id, 'edit'); // read again inside the queue
  if (!r) return res.status(404).json({ error: 'Booking not found.' });
  if (r.status === 'rejected') return res.status(400).json({ error: 'This booking is cancelled.' });
  if (req.user.role === 'client' && r.start < today()) return res.status(400).json({ error: 'This trip has already departed.' });
  const person = parseInt(req.body.person, 10);
  const kind = req.body.kind;
  if (!(person >= 0 && person < (r.travelers || []).length)) return res.status(400).json({ error: 'Choose the traveller.' });
  if (!KINDS.includes(kind)) return res.status(400).json({ error: 'Choose what the paper is.' });
  const replacing = (r.documents || []).filter((d) => d.person === person && d.kind === kind && d.uploadedBy === req.user.username).reduce((n, d) => n + (d.size || 0), 0);
  if (!(await docs.clientHasRoom(req, req.file && req.file.size, replacing))) return res.status(400).json({ error: docs.QUOTA_FULL });
  let saved;
  try { saved = await docs.save(AREA, r._id, req.file); } catch (e) { docs.refundClientBytes(req, req.file && req.file.size); throw e; }
  if (saved.error) { docs.refundClientBytes(req, req.file && req.file.size); return res.status(400).json({ error: saved.error }); }
  const old = (r.documents || []).filter((d) => d.person === person && d.kind === kind);
  r.documents = [...(r.documents || []).filter((d) => !(d.person === person && d.kind === kind)), { person, kind, ...saved, uploadedBy: req.user.username }];
  try { await r.save(); } catch (e) { await docs.remove(AREA, r._id, saved.file); docs.refundClientBytes(req, req.file && req.file.size); throw e; } // no file without its paper
  old.forEach((d) => docs.remove(AREA, r._id, d.file));
  res.status(201).json({ documents: docList(r), missing: missingOf(r) });
})));

// GET /api/booking-docs/:id/:docId → the file
router.get('/:id/:docId', wrap(async (req, res) => {
  const r = await bookingFor(req, req.params.id, 'view');
  const d = r && (r.documents || []).find((x) => String(x._id) === req.params.docId);
  if (!d) return res.status(404).json({ error: 'File not found.' });
  docs.send(res, AREA, r._id, d);
}));

// DELETE /api/booking-docs/:id/:docId
router.delete('/:id/:docId', wrap(async (req, res) => {
  const r = await bookingFor(req, req.params.id, 'edit');
  const d = r && (r.documents || []).find((x) => String(x._id) === req.params.docId);
  if (!d) return res.status(404).json({ error: 'File not found.' });
  // the same rule as uploading: a client changes the papers only until the trip departs
  if (req.user.role === 'client' && r.start < today()) return res.status(400).json({ error: 'This trip has already departed.' });
  r.documents = r.documents.filter((x) => String(x._id) !== req.params.docId);
  await r.save();
  docs.remove(AREA, r._id, d.file);
  res.json({ documents: docList(r), missing: missingOf(r) });
}));

module.exports = router;
module.exports.missingOf = missingOf;
