// Makkah & Madinah guide (places to visit, restaurants, hospitals, emergency numbers).
// Anyone logged in can read it (clients see it in "My trip now"); the Admin, "schedule" or
// "tripUpdates" (tour guides) edit it in the Trip follow-up tab.

const express = require('express');
const mongoose = require('mongoose');
const GuidePlace = require('../models/GuidePlace');
const { requireAuth } = require('../middleware/auth');
const { requirePower, contractPermsFor } = require('../lib/permissions');

const router = express.Router();
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const canEdit = requirePower('schedule', 'tripUpdates');
const str = (v, max) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');
const CITIES = ['makkah', 'madinah', 'both'], CATS = ['visit', 'restaurant', 'hospital', 'emergency'];
const MAP_RX = /^https:\/\/(www\.)?(google\.[a-z.]+\/maps|maps\.google\.[a-z.]+|maps\.app\.goo\.gl|goo\.gl\/maps)/i;
const { coordsFromLink } = require('../lib/mapCoords');
// "lat, lng" (numbers or text). Returns { lat, lng }, null (empty) or false (wrong).
function coordsOf(lat, lng) {
  if ((lat === '' || lat == null) && (lng === '' || lng == null)) return null;
  const a = Number(lat), b = Number(lng);
  if (!isFinite(a) || !isFinite(b) || Math.abs(a) > 90 || Math.abs(b) > 180) return false;
  return { lat: Math.round(a * 1e6) / 1e6, lng: Math.round(b * 1e6) / 1e6 };
}
const MAP_ERR = 'The map link must be a Google Maps link (https://maps.app.goo.gl/... or https://www.google.com/maps/...).';

// GET /api/guide (?all=1 for editors: with hidden places)
router.get('/', requireAuth, wrap(async (req, res) => {
  let all = false;
  if (req.query.all === '1') { const p = await contractPermsFor(req.user); all = !!(p.admin || p.schedule || p.tripUpdates); }
  res.json(await GuidePlace.find(all ? {} : { hidden: { $ne: true } }).sort({ order: 1, createdAt: 1 }).lean());
}));

// One place from the form, checked. Returns { doc } or { error }.
async function placeFrom(b) {
  const city = CITIES.includes(b.city) ? b.city : '', category = CATS.includes(b.category) ? b.category : '';
  if (!city) return { error: 'Choose the city.' };
  if (!category) return { error: 'Choose the type of place.' };
  const name = { ar: str(b.name && b.name.ar, 120), en: str(b.name && b.name.en, 120) };
  if (!name.ar && !name.en) return { error: 'Write the name of the place.' };
  const about = { ar: str(b.about && b.about.ar, 400), en: str(b.about && b.about.en, 400) };
  const phone = str(b.phone, 30).replace(/[^\d+]/g, '');
  const mapUrl = str(b.mapUrl, 500);
  if (mapUrl && !MAP_RX.test(mapUrl)) return { error: MAP_ERR };
  // The location: typed / from this device, else read from the map link.
  let at = coordsOf(b.lat, b.lng);
  if (at === false) return { error: 'Check the location (latitude, longitude).' };
  if (!at && mapUrl) at = await coordsFromLink(mapUrl);
  // Branches: label (Arabic / English), city, phone, map link.
  const list = Array.isArray(b.branches) ? b.branches : [];
  if (list.length > 40) return { error: 'At most 40 branches.' };
  const branches = [];
  for (const x of list) {
    const label = { ar: str(x && x.label && x.label.ar, 120), en: str(x && x.label && x.label.en, 120) };
    const bPhone = str(x && x.phone, 30).replace(/[^\d+]/g, ''), bMap = str(x && x.mapUrl, 500);
    const bCity = ['makkah', 'madinah'].includes(x && x.city) ? x.city : (city === 'both' ? '' : city);
    if (!label.ar && !label.en && !bPhone && !bMap) continue; // an empty row
    if (!label.ar && !label.en) return { error: 'Write the name of each branch (e.g. Al-Aziziyah branch).' };
    if (!bCity) return { error: `Choose the city of the branch "${label.ar || label.en}".` };
    if (bMap && !MAP_RX.test(bMap)) return { error: MAP_ERR };
    let bAt = coordsOf(x.lat, x.lng);
    if (bAt === false) return { error: `Check the location of the branch "${label.ar || label.en}".` };
    if (!bAt && bMap) bAt = await coordsFromLink(bMap);
    branches.push({ label, city: bCity, phone: bPhone || undefined, mapUrl: bMap || undefined, ...(bAt || {}) });
  }
  return { doc: { city, category, name, about, phone: phone || undefined, mapUrl: mapUrl || undefined, branches: branches.length ? branches : undefined, ...(at || {}), hidden: !!b.hidden } };
}

// POST /api/guide/locate { url } → the location in a Google Maps link (for the editor's "From the map link").
router.post('/locate', requireAuth, canEdit, wrap(async (req, res) => {
  const url = str(req.body && req.body.url, 500);
  if (!url || !MAP_RX.test(url)) return res.status(400).json({ error: MAP_ERR });
  const at = await coordsFromLink(url);
  if (!at) return res.status(404).json({ error: 'No location found in this link. Open the place in Google Maps, press Share, and copy the link again.' });
  res.json(at);
}));

router.post('/', requireAuth, canEdit, wrap(async (req, res) => {
  const { doc, error } = await placeFrom(req.body || {});
  if (error) return res.status(400).json({ error });
  const last = await GuidePlace.findOne().sort({ order: -1 }).select('order').lean();
  res.status(201).json(await GuidePlace.create({ ...doc, order: ((last && last.order) || 0) + 1, updatedBy: req.user.username }));
}));

router.put('/:id', requireAuth, canEdit, wrap(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: 'Not found.' });
  const { doc, error } = await placeFrom(req.body || {});
  if (error) return res.status(400).json({ error });
  const unset = {};
  if (doc.lat === undefined) { unset.lat = 1; unset.lng = 1; }
  if (!doc.phone) { delete doc.phone; unset.phone = 1; }
  if (!doc.mapUrl) { delete doc.mapUrl; unset.mapUrl = 1; }
  if (!doc.branches) { delete doc.branches; unset.branches = 1; }
  const p = await GuidePlace.findByIdAndUpdate(req.params.id, { $set: { ...doc, updatedBy: req.user.username }, ...(Object.keys(unset).length ? { $unset: unset } : {}) }, { new: true }).lean();
  if (!p) return res.status(404).json({ error: 'Not found.' });
  res.json(p);
}));

router.delete('/:id', requireAuth, canEdit, wrap(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: 'Not found.' });
  await GuidePlace.deleteOne({ _id: req.params.id });
  res.json({ ok: true });
}));

module.exports = router;
