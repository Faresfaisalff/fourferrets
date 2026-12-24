// Private uploaded papers (passport photos, personal photos, IDs): kept outside the public folders
// under backend/private-uploads/<area>/<record id>/ and only ever sent through access checks.

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const { encBuffer, decBuffer } = require('./dataCrypto');

const ROOT = path.join(__dirname, '..', 'private-uploads');
const MAX_BYTES = 6 * 1024 * 1024;
const upload = multer({ storage: multer.memoryStorage(), limits: require('./security').uploadLimits(MAX_BYTES) }); // papers: person, kind

// What the file really is, from its first bytes (not its name).
function sniff(buf) {
  if (!buf || buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return { mime: 'image/jpeg', ext: 'jpg' };
  if (buf.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return { mime: 'image/png', ext: 'png' };
  if (buf.slice(0, 4).toString('ascii') === 'RIFF' && buf.slice(8, 12).toString('ascii') === 'WEBP') return { mime: 'image/webp', ext: 'webp' };
  if (buf.slice(0, 5).toString('ascii') === '%PDF-') return { mime: 'application/pdf', ext: 'pdf' };
  return null;
}

/** Express middleware: one file in the "file" field, with a friendly error. */
function singleFile(req, res, next) {
  upload.single('file')(req, res, (err) => {
    if (err) return res.status(400).json({ error: err.code === 'LIMIT_FILE_SIZE' ? 'The file is too big (6 MB at most).' : 'Could not read the file.' });
    next();
  });
}

/** The folder of one record's papers. Only known area names and database record numbers are accepted,
 *  so a path can never lead outside the private folder. */
function dirOf(area, recordId) {
  if (!/^[a-z][a-z-]{0,30}$/.test(String(area)) || !/^[a-f0-9]{24}$/.test(String(recordId))) throw new Error('Bad document folder');
  return path.join(ROOT, area, String(recordId));
}

// Papers are never saved when the disk would be left with less than this: uploads (anyone can sign up)
// must not fill the disk the database and backups share.
const MIN_FREE_BYTES = 2 * 1024 ** 3;
const DISK_FULL = "We can't save papers right now. Please try again later or contact us.";
async function diskHasRoom(dir, size) {
  try { const s = await fs.promises.statfs(dir); return s.bavail * s.bsize - size >= MIN_FREE_BYTES; } catch (e) { return true; } // can't tell: don't block uploads
}

/** Save an uploaded file. Returns { file, mime, size } or { error }. */
async function save(area, recordId, uploaded) {
  if (!uploaded) return { error: 'Choose a file.' };
  const type = sniff(uploaded.buffer);
  if (!type) return { error: 'Upload a photo (JPG, PNG, WEBP) or a PDF.' };
  const dir = dirOf(area, recordId);
  await fs.promises.mkdir(dir, { recursive: true });
  if (!(await diskHasRoom(dir, uploaded.buffer.length))) { console.error('Paper not saved: less than 2 GB free on the disk'); return { error: DISK_FULL }; }
  const file = crypto.randomBytes(16).toString('hex') + '.' + type.ext;
  await fs.promises.writeFile(path.join(dir, file), encBuffer(uploaded.buffer)); // saved encrypted
  return { file, mime: type.mime, size: uploaded.size };
}

const remove = (area, recordId, file) => { try { return fs.promises.unlink(path.join(dirOf(area, recordId), path.basename(file))).catch(() => {}); } catch (e) { return Promise.resolve(); } };

/** Send a stored file privately (never cached, never guessed as another type). */
function send(res, area, recordId, doc) {
  const full = path.join(dirOf(area, recordId), path.basename(doc.file));
  if (!fs.existsSync(full)) return res.status(404).json({ error: 'File not found.' });
  res.setHeader('Content-Type', doc.mime || 'application/octet-stream');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('Content-Disposition', 'inline');
  res.setHeader('Content-Security-Policy', 'sandbox'); // opened directly, a crafted PDF or picture can't run anything here
  sendFileDecrypted(res, full);
}

/** Send a private file, decrypting it (files saved before encryption are sent as they are). */
function sendFileDecrypted(res, full) {
  fs.promises.readFile(full).then((buf) => res.end(decBuffer(buf))).catch(() => { if (!res.headersSent) res.status(500).json({ error: 'Could not open the file.' }); });
}

// A client account keeps at most this much in papers (Hajj and bookings together): 10 people x 4 papers x 6 MB
// fits easily, and anyone signing up can't fill the disk the database and backups share.
const CLIENT_MAX_BYTES = 300 * 1024 * 1024;
const QUOTA_FULL = 'You have uploaded a lot of papers already. Please contact us to upload more.';
/** Room for `size` more bytes of papers uploaded by this client? `replacing`: bytes of the paper the upload replaces. */
async function clientHasRoom(user, size, replacing = 0) {
  if (!user || user.role !== 'client') return true;
  const sumOf = (model) => require('../models/' + model).aggregate([
    { $match: { 'documents.uploadedBy': user.username } }, { $unwind: '$documents' },
    { $match: { 'documents.uploadedBy': user.username } }, { $group: { _id: null, n: { $sum: { $ifNull: ['$documents.size', 0] } } } }]);
  const [h, r] = await Promise.all([sumOf('HajjApplication'), sumOf('Reservation')]);
  return ((h[0] && h[0].n) || 0) + ((r[0] && r[0].n) || 0) - (replacing || 0) + (size || 0) <= CLIENT_MAX_BYTES;
}

module.exports = { ROOT, sniff, singleFile, save, remove, send, sendFileDecrypted, clientHasRoom, QUOTA_FULL };
