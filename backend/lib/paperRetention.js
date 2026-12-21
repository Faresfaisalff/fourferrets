// Passports and photos are not kept for ever (owner's decision, 2026-12-21): 30 days after a booking's trip ends,
// or 30 days after a booking or a Hajj application is cancelled (or the lottery is lost), its papers are deleted.
// Hajj seasons have no end date here, so papers of registered / won / booked applications stay until then.

const fs = require('fs');
const path = require('path');
const Reservation = require('../models/Reservation');
const HajjApplication = require('../models/HajjApplication');
const { ROOT } = require('./privateDocs');

const KEEP_DAYS = 30;

function dueFilters(now = new Date()) {
  const cut = new Date(now.getTime() - KEEP_DAYS * 86400000);
  const cutDay = cut.toLocaleDateString('en-CA');
  return {
    bookings: { 'documents.0': { $exists: true }, $or: [
      { status: { $ne: 'rejected' }, end: { $lt: cutDay } },             // the trip ended more than 30 days ago
      { status: 'rejected', updatedAt: { $lt: cut } }                     // cancelled more than 30 days ago
    ] },
    hajj: { 'documents.0': { $exists: true }, status: { $in: ['cancelled', 'lost'] }, updatedAt: { $lt: cut } }
  };
}

/** How many records have papers that are due (nothing is deleted). */
async function countDue(now) {
  const f = dueFilters(now);
  return { bookings: await Reservation.countDocuments(f.bookings), hajj: await HajjApplication.countDocuments(f.hajj) };
}

/** Delete the papers that are due: the files first, then the list on the record. Returns how many records. */
async function removeDuePapers(now) {
  const f = dueFilters(now);
  const done = { bookings: 0, hajj: 0 };
  for (const [Model, filter, area, key] of [[Reservation, f.bookings, 'bookings', 'bookings'], [HajjApplication, f.hajj, 'hajj', 'hajj']]) {
    for (const r of await Model.find(filter).select('_id').lean()) {
      // still due right now? (e.g. its trip dates were just moved)
      if (!(await Model.exists({ _id: r._id, ...filter }))) continue;
      // the files first: if they can't be deleted the record keeps its list, and the next day tries again
      try { await fs.promises.rm(path.join(ROOT, area, String(r._id)), { recursive: true, force: true }); }
      catch (e) { console.error(`Paper clean-up: could not delete the files of ${area} record ${r._id}:`, e.code || e.message); continue; }
      const res = await Model.updateOne({ _id: r._id, ...filter }, { $set: { documents: [], papersRemovedAt: new Date() } }, { timestamps: false });
      if (res.modifiedCount) done[key]++;
    }
  }
  return done;
}

/** At start-up and then once a day. */
function startPaperRetention() {
  const tick = () => removeDuePapers()
    .then((d) => { if (d.bookings || d.hajj) console.log(`Old papers deleted: ${d.bookings} booking(s), ${d.hajj} Hajj application(s)`); })
    .catch((e) => console.error('Paper clean-up failed:', e.message));
  setTimeout(tick, 2 * 60 * 1000).unref();
  setInterval(tick, 24 * 60 * 60 * 1000).unref();
}

module.exports = { KEEP_DAYS, dueFilters, countDue, removeDuePapers, startPaperRetention };
