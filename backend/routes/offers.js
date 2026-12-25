const express = require('express');
const { requirePower } = require('../lib/permissions');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const multer = require('multer');
const Offer = require('../models/Offer');
const { requireAuth, requireRole } = require('../middleware/auth');

const router = express.Router();
const { wrap } = require('../lib/http');

// Offer pictures are saved in backend/uploads/offers and served at /uploads/offers/<file>.
const UPLOAD_DIR = path.join(__dirname, '..', 'uploads', 'offers');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

// The picture is kept in memory first; its type is read from its first bytes (not from what the
// browser says), then it's saved with a random name and that type's extension.
const upload = multer({ storage: multer.memoryStorage(), limits: require('../lib/security').uploadLimits(4 * 1024 * 1024, 20, 20000) }); // the offer's text fields
function imageType(buf) {
  if (buf && buf.length >= 6 && /^GIF8[79]a$/.test(buf.slice(0, 6).toString('ascii'))) return '.gif';
  const t = require('../lib/privateDocs').sniff(buf);
  return t && t.mime !== 'application/pdf' ? '.' + t.ext : null;
}
const withUpload = (req, res, next) => upload.single('image')(req, res, (err) => {
  if (err) return res.status(err.status || 400).json({ error: err.code === 'LIMIT_FILE_SIZE' ? 'The picture must be 4 MB or smaller.' : 'Could not read the picture.' });
  if (!req.file) return next();
  const ext = imageType(req.file.buffer);
  if (!ext) return res.status(400).json({ error: 'The picture must be a JPG, PNG, WEBP or GIF.' });
  // published: without the picture's hidden details (place, phone, date); a picture that can't be cleaned is refused
  const data = require('../lib/imageMeta').stripImageMeta(req.file.buffer, ext === '.gif' ? 'image/gif' : require('../lib/privateDocs').sniff(req.file.buffer).mime);
  if (!data) return res.status(400).json({ error: 'Could not read the picture.' });
  const filename = crypto.randomBytes(12).toString('hex') + ext;
  fs.promises.writeFile(path.join(UPLOAD_DIR, filename), data)
    .then(() => { req.file.filename = filename; req.file.buffer = null; next(); })
    .catch(next);
});

function removeImage(file) {
  if (!file || !/^[a-f0-9]{24}\.(jpg|png|webp|gif)$/.test(file)) return; // only our own generated names
  fs.promises.unlink(path.join(UPLOAD_DIR, file)).catch(() => {});
}

const todayStr = () => new Date().toLocaleDateString('en-CA');
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Read the offer form (multipart fields) into a clean object, or { error }. */
function readOffer(body) {
  const b = body || {};
  const s = (v, max) => (typeof v === 'string' || typeof v === 'number' ? String(v) : '').trim().slice(0, max);
  const out = {
    title: { en: s(b.titleEn, 120), ar: s(b.titleAr, 120) },
    text: { en: s(b.textEn, 600), ar: s(b.textAr, 600) },
    badge: { en: s(b.badgeEn, 30), ar: s(b.badgeAr, 30) },
    ctaText: { en: s(b.ctaTextEn, 40), ar: s(b.ctaTextAr, 40) },
    ctaLink: s(b.ctaLink, 500),
    active: b.active === true || b.active === 'true' || b.active === 'on' || b.active === '1',
    startDate: DATE_RE.test(b.startDate || '') ? b.startDate : '',
    endDate: DATE_RE.test(b.endDate || '') ? b.endDate : '',
    order: Number.isFinite(Number(b.order)) ? Math.round(Number(b.order)) : 0
  };
  if (!out.title.en && !out.title.ar) return { error: 'Add a title (English or Arabic).' };
  // Only web links or links to a section of this site — never javascript: or other schemes.
  if (out.ctaLink && !/^(https?:\/\/[^\s]+|#[A-Za-z][\w-]*)$/.test(out.ctaLink)) {
    return { error: 'The button link must start with https:// or be a page section like #schedule.' };
  }
  if (out.startDate && out.endDate && out.endDate < out.startDate) return { error: 'The end date is before the start date.' };
  return { offer: out };
}

// GET /api/offers - public: offers to show right now
router.get('/', wrap(async (req, res) => {
  const today = todayStr();
  const offers = await Offer.find({ active: true }).sort({ order: 1, createdAt: -1 }).lean();
  res.json(offers
    .filter((o) => (!o.startDate || o.startDate <= today) && (!o.endDate || o.endDate >= today))
    .map(({ createdBy, __v, ...o }) => o));
}));

// Everything below: the Admin and employees with the "offers" power.
router.use(requireAuth, requirePower('offers'));

// GET /api/offers/all - every offer, including hidden and expired ones
router.get('/all', wrap(async (req, res) => {
  res.json(await Offer.find().sort({ order: 1, createdAt: -1 }).lean());
}));

// POST /api/offers  (multipart: fields + optional "image")
router.post('/', withUpload, wrap(async (req, res) => {
  const { offer, error } = readOffer(req.body);
  if (error) { if (req.file) removeImage(req.file.filename); return res.status(400).json({ error }); }
  const created = await Offer.create({ ...offer, image: req.file ? req.file.filename : '', createdBy: req.user.username });
  const today = todayStr();
  if (created.active && (!created.startDate || created.startDate <= today) && (!created.endDate || created.endDate >= today)) {
    require('../lib/push').notifyAllClients('newOffer', { id: created._id, title: created.title });
  }
  res.status(201).json(created);
}));

// PUT /api/offers/:id  (multipart; "removeImage=true" clears the picture)
router.put('/:id', withUpload, wrap(async (req, res) => {
  const existing = await Offer.findById(req.params.id).catch(() => null);
  if (!existing) { if (req.file) removeImage(req.file.filename); return res.status(404).json({ error: 'Offer not found.' }); }
  const { offer, error } = readOffer(req.body);
  if (error) { if (req.file) removeImage(req.file.filename); return res.status(400).json({ error }); }
  let image = existing.image;
  if (req.file || req.body.removeImage === 'true') { removeImage(existing.image); image = req.file ? req.file.filename : ''; }
  Object.assign(existing, offer, { image });
  await existing.save();
  res.json(existing);
}));

// PATCH /api/offers/:id/active  { active }
router.patch('/:id/active', wrap(async (req, res) => {
  const v = req.body && req.body.active;
  if (![true, false, 'true', 'false'].includes(v)) return res.status(400).json({ error: 'Choose on or off.' }); // "false" is off, not on
  const o = await Offer.findByIdAndUpdate(req.params.id, { active: v === true || v === 'true' }, { new: true }).catch(() => null);
  if (!o) return res.status(404).json({ error: 'Offer not found.' });
  res.json(o);
}));

// DELETE /api/offers/:id
router.delete('/:id', wrap(async (req, res) => {
  const o = await Offer.findByIdAndDelete(req.params.id).catch(() => null);
  if (!o) return res.status(404).json({ error: 'Offer not found.' });
  removeImage(o.image);
  res.json({ success: true });
}));

module.exports = router;
