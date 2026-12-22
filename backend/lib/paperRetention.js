// Passports and photos are not kept for ever (owner's decision, 2026-12-21): 30 days after a booking's trip ends,
// or 30 days after a booking or a Hajj application is cancelled (or the lottery is lost), its papers are deleted.
// Hajj applications still open (registered / won / booked): 30 days after Hajj ends, i.e. after 13 Dhul-Hijjah of
// the season's Hijri year (read from its year text, e.g. "1448 / 2027"; owner's decision, 2026-12-22).
// A season whose year has no Hijri number keeps its papers (the season form asks for it).

const fs = require('fs');
const path = require('path');
const Reservation = require('../models/Reservation');
const HajjApplication = require('../models/HajjApplication');
const HajjSeason = require('../models/HajjSeason');
const { ROOT } = require('./privateDocs');

const KEEP_DAYS = 30;

/** The Hijri year in a season's year text ("1448 / 2027", "١٤٤٨ هـ"): a number 1400-1599, else null
 *  (also null when two different ones are written: which one sets the deletion date would be unclear). */
function hijriYearOf(text) {
  const w = String(text || '').replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
  const all = [...new Set(w.match(/(?<!\d)1[45]\d\d(?!\d)/g) || [])];
  return all.length === 1 ? Number(all[0]) : null;
}

/** The day ("YYYY-MM-DD") of 13 Dhul-Hijjah, the last day of Hajj, of a Hijri year (Umm al-Qura calendar). */
function hajjEndDay(hy) {
  const f = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { day: 'numeric', month: 'numeric', year: 'numeric', timeZone: 'UTC' });
  // about where it falls (a Hijri year is 354.37 days; 1 Muharram 1 AH was 16 July 622), then the exact day nearby
  const near = Date.UTC(622, 6, 16) + ((hy - 1) * 354.367 + 11 * 29.53 + 12) * 864e5;
  for (let d = -40; d <= 40; d++) {
    const t = new Date(near + d * 864e5);
    const p = Object.fromEntries(f.formatToParts(t).map((x) => [x.type, x.value]));
    if (Number(p.year) === hy && Number(p.month) === 12 && Number(p.day) === 13) return t.toISOString().slice(0, 10);
  }
  return null;
}

/** Is the Hajj of this season year over by more than 30 days (its papers are due)? */
function seasonPapersDue(yearText, now = new Date()) {
  const cutDay = new Date(now.getTime() - KEEP_DAYS * 86400000).toLocaleDateString('en-CA');
  const hy = hijriYearOf(yearText), end = hy && hajjEndDay(hy);
  return !!(end && end < cutDay);
}

/** The seasons whose Hajj ended more than 30 days ago. */
async function seasonsDone(now = new Date()) {
  return (await HajjSeason.find({}).select('year').lean()).filter((s) => seasonPapersDue(s.year, now)).map((s) => s._id);
}

function dueFilters(now = new Date(), doneSeasons = []) {
  const cut = new Date(now.getTime() - KEEP_DAYS * 86400000);
  const cutDay = cut.toLocaleDateString('en-CA');
  return {
    bookings: { 'documents.0': { $exists: true }, $or: [
      { status: { $ne: 'rejected' }, end: { $lt: cutDay } },             // the trip ended more than 30 days ago
      { status: 'rejected', updatedAt: { $lt: cut } }                     // cancelled more than 30 days ago
    ] },
    hajj: { 'documents.0': { $exists: true }, $or: [
      { status: { $in: ['cancelled', 'lost'] }, updatedAt: { $lt: cut } },  // cancelled or lost more than 30 days ago
      { seasonId: { $in: doneSeasons } }                                     // its season's Hajj ended more than 30 days ago
    ] }
  };
}

/** How many records have papers that are due (nothing is deleted). */
async function countDue(now) {
  const f = dueFilters(now, await seasonsDone(now));
  return { bookings: await Reservation.countDocuments(f.bookings), hajj: await HajjApplication.countDocuments(f.hajj) };
}

/** Delete the papers that are due: the files first, then the list on the record. Returns how many records. */
async function removeDuePapers(now) {
  const f = dueFilters(now, await seasonsDone(now));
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

module.exports = { KEEP_DAYS, hijriYearOf, hajjEndDay, seasonPapersDue, seasonsDone, dueFilters, countDue, removeDuePapers, startPaperRetention };
