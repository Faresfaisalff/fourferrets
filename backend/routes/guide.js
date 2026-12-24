// Makkah & Madinah guide (places to visit, restaurants, hospitals, emergency numbers).
// Anyone logged in can read it (clients see it in "My trip now"); the Admin, "schedule" or
// "tripUpdates" (tour guides) edit it on the guide page or in the Trip follow-up tab.

const express = require('express');
const mongoose = require('mongoose');
const GuidePlace = require('../models/GuidePlace');
const { requireAuth } = require('../middleware/auth');
const { requirePower, contractPermsFor } = require('../lib/permissions');

const router = express.Router();
const { wrap } = require('../lib/http');
const canEdit = requirePower('schedule', 'tripUpdates');
const str = (v, max) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');
const CITIES = ['makkah', 'madinah', 'both'], CATS = ['visit', 'restaurant', 'hospital', 'shopping', 'transport', 'emergency'];
// Only real Google Maps links (the whole host name is checked, see lib/mapCoords.js).
const { coordsFromLink, isMapsLink } = require('../lib/mapCoords');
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
  // Who last edited a place is for staff only.
  res.json(await GuidePlace.find(all ? {} : { hidden: { $ne: true } }).select(req.user.role === 'client' ? '-updatedBy -createdBy' : '').sort({ order: 1, createdAt: 1 }).lean());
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
  if (mapUrl && !isMapsLink(mapUrl)) return { error: MAP_ERR };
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
    if (bMap && !isMapsLink(bMap)) return { error: MAP_ERR };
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
  if (!url || !isMapsLink(url)) return res.status(400).json({ error: MAP_ERR });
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
  const gone = await GuidePlace.findOneAndDelete({ _id: req.params.id }).lean();
  if (gone) [gone.logo, ...(gone.photos || []).map((p) => p.file)].filter(Boolean).forEach(removePic);
  res.json({ ok: true });
}));

/* ---------------- logo and photos of a place (public pictures, shown to clients) ---------------- */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const { sniff } = require('../lib/privateDocs');
const PIC_DIR = path.join(__dirname, '..', 'uploads', 'guide');
const MAX_PHOTOS = 10;
const picUpload = multer({ storage: multer.memoryStorage(), limits: require('../lib/security').uploadLimits(6 * 1024 * 1024, 10) });
const removePic = (file) => fs.promises.unlink(path.join(PIC_DIR, path.basename(file))).catch(() => {});
const withPic = (req, res, next) => picUpload.single('file')(req, res, (err) => (err
  ? res.status(400).json({ error: err.code === 'LIMIT_FILE_SIZE' ? 'The picture is too big (6 MB at most).' : 'Could not read the picture.' })
  : next()));
// Saves the uploaded picture (checked by its first bytes, not its name). Returns the file name or null.
async function savePic(file) {
  const type = file && sniff(file.buffer);
  if (!type || type.mime === 'application/pdf') return null;
  const data = require('../lib/imageMeta').stripImageMeta(file.buffer, type.mime); // published: without its hidden details
  if (!data) return null;
  await fs.promises.mkdir(PIC_DIR, { recursive: true });
  const name = crypto.randomBytes(12).toString('hex') + '.' + type.ext;
  await fs.promises.writeFile(path.join(PIC_DIR, name), data);
  return name;
}
const placeOr404 = async (req, res) => {
  const p = mongoose.isValidObjectId(req.params.id) && await GuidePlace.findById(req.params.id);
  if (!p) res.status(404).json({ error: 'Not found.' });
  return p || null;
};

// PUT /api/guide/:id/logo (multipart: file) - a new logo replaces the old one. DELETE removes it.
router.put('/:id/logo', requireAuth, canEdit, withPic, wrap(async (req, res) => {
  const p = await placeOr404(req, res); if (!p) return;
  const file = await savePic(req.file);
  if (!file) return res.status(400).json({ error: 'Upload a picture (JPG, PNG or WEBP).' });
  const old = p.logo;
  p.logo = file; p.updatedBy = req.user.username;
  await p.save();
  if (old) removePic(old);
  res.json(p.toObject());
}));
router.delete('/:id/logo', requireAuth, canEdit, wrap(async (req, res) => {
  const p = await placeOr404(req, res); if (!p) return;
  const old = p.logo;
  p.logo = undefined; p.updatedBy = req.user.username;
  await p.save();
  if (old) removePic(old);
  res.json(p.toObject());
}));
// POST /api/guide/:id/photos (multipart: file, caption) - at most 10 photos. DELETE .../photos/:photoId.
router.post('/:id/photos', requireAuth, canEdit, withPic, wrap(async (req, res) => {
  const p = await placeOr404(req, res); if (!p) return;
  if ((p.photos || []).length >= MAX_PHOTOS) return res.status(400).json({ error: `A place can have up to ${MAX_PHOTOS} photos.` });
  const file = await savePic(req.file);
  if (!file) return res.status(400).json({ error: 'Upload a picture (JPG, PNG or WEBP).' });
  const caption = str(req.body && req.body.caption, 120) || undefined;
  const updated = await GuidePlace.findOneAndUpdate(
    { _id: p._id, $expr: { $lt: [{ $size: { $ifNull: ['$photos', []] } }, MAX_PHOTOS] } },
    { $push: { photos: { file, caption } }, $set: { updatedBy: req.user.username } }, { new: true }).lean();
  if (!updated) { removePic(file); return res.status(400).json({ error: `A place can have up to ${MAX_PHOTOS} photos.` }); }
  res.status(201).json(updated);
}));
router.delete('/:id/photos/:photoId', requireAuth, canEdit, wrap(async (req, res) => {
  const p = await placeOr404(req, res); if (!p) return;
  const photo = (p.photos || []).find((x) => String(x._id) === req.params.photoId);
  if (!photo) return res.status(404).json({ error: 'Photo not found.' });
  p.photos = p.photos.filter((x) => String(x._id) !== req.params.photoId);
  if (!p.photos.length) p.photos = undefined;
  p.updatedBy = req.user.username;
  await p.save();
  removePic(photo.file);
  res.json(p.toObject());
}));

module.exports = router;
