// Encryption of client data at rest (AES-256-GCM).
// Personal fields are saved encrypted ("enc:1:..."), so a copy of the database, a backup file or the
// uploads folder shows nothing readable without the key. The website decrypts them when it reads them.
// Lookups that must work on encrypted fields (phone, national ID, email) use a keyed fingerprint (HMAC),
// which can't be turned back into the number.
//
// The key: DATA_KEY in the environment (64 hex characters), or the file backend/secrets/data.key.
// Make it with: node scripts/setup-encryption.js   — and keep a copy of the key somewhere safe:
// WITHOUT THE KEY THE ENCRYPTED DATA CAN NEVER BE READ AGAIN.
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const PREFIX = 'enc:1:';
const KEY_FILE = path.join(__dirname, '..', 'secrets', 'data.key');
let KEY = null, HKEY = null;

function loadKey() {
  let hex = (process.env.DATA_KEY || '').trim();
  if (!hex && fs.existsSync(KEY_FILE)) hex = fs.readFileSync(KEY_FILE, 'utf8').trim();
  if (!hex) { KEY = HKEY = null; return false; }
  if (!/^[0-9a-f]{64}$/i.test(hex)) throw new Error('The data key must be 64 hex characters (DATA_KEY or secrets/data.key).');
  const master = Buffer.from(hex, 'hex');
  // separate keys for encrypting and for fingerprints
  KEY = crypto.createHmac('sha256', master).update('ff-encrypt').digest();
  HKEY = crypto.createHmac('sha256', master).update('ff-fingerprint').digest();
  return true;
}
loadKey();

const enabled = () => !!KEY;
const isEnc = (v) => typeof v === 'string' && v.startsWith(PREFIX);

/** Encrypt one text value (empty values and already-encrypted ones are left as they are). */
function enc(v) {
  if (!KEY || v === null || v === undefined || v === '' || typeof v !== 'string' || isEnc(v)) return v;
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', KEY, iv);
  const data = Buffer.concat([c.update(v, 'utf8'), c.final()]);
  return PREFIX + Buffer.concat([iv, c.getAuthTag(), data]).toString('base64');
}

/** Decrypt one value (plain values from before encryption are returned as they are). */
function dec(v) {
  if (!isEnc(v)) return v;
  if (!KEY) return v; // no key: stays unreadable
  try {
    const b = Buffer.from(v.slice(PREFIX.length), 'base64');
    const d = crypto.createDecipheriv('aes-256-gcm', KEY, b.subarray(0, 12));
    d.setAuthTag(b.subarray(12, 28));
    return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8');
  } catch (e) { return v; }
}

/** Keyed fingerprint for exact lookups (same input → same value; can't be reversed). */
function fp(v, kind) {
  if (!HKEY || v === null || v === undefined) return undefined;
  let s = String(dec(v));
  if (kind === 'digits') s = s.replace(/\D/g, '');
  else if (kind === 'email') s = s.trim().toLowerCase();
  if (!s) return undefined;
  return crypto.createHmac('sha256', HKEY).update(kind + ':' + s).digest('base64').slice(0, 32);
}

/** Encrypt / decrypt a whole file's bytes (uploaded papers, backups). */
const FILE_MAGIC = Buffer.from('FFENC1');
function encBuffer(buf) {
  if (!KEY) return buf;
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', KEY, iv);
  const data = Buffer.concat([c.update(buf), c.final()]);
  return Buffer.concat([FILE_MAGIC, iv, c.getAuthTag(), data]);
}
const isEncBuffer = (buf) => buf.length > 34 && buf.subarray(0, 6).equals(FILE_MAGIC);
function decBuffer(buf) {
  if (!isEncBuffer(buf)) return buf;
  if (!KEY) throw new Error('This file is encrypted and the data key is missing.');
  const d = crypto.createDecipheriv('aes-256-gcm', KEY, buf.subarray(6, 18));
  d.setAuthTag(buf.subarray(18, 34));
  return Buffer.concat([d.update(buf.subarray(34)), d.final()]);
}

/* ---- walking paths like 'client.name', 'travelers.name', 'sheet.v' inside documents and arrays ---- */
function mapPath(obj, parts, fn) {
  if (obj === null || obj === undefined) return;
  const node = obj._doc || obj; // mongoose (sub)documents keep their values in _doc
  const [head, ...rest] = parts;
  const val = node[head];
  if (val === undefined || val === null) return;
  if (!rest.length) {
    if (Array.isArray(val)) { for (let i = 0; i < val.length; i++) if (typeof val[i] === 'string') val[i] = fn(val[i]); }
    else if (typeof val === 'string') node[head] = fn(val);
    return;
  }
  if (Array.isArray(val)) val.forEach((item) => mapPath(item, rest, fn));
  else mapPath(val, rest, fn);
}
const walk = (obj, paths, fn) => paths.forEach((p) => mapPath(obj, p.split('.'), fn));

module.exports = { enabled, enc, dec, fp, isEnc, encBuffer, decBuffer, isEncBuffer, walk, mapPath, loadKey, KEY_FILE, PREFIX };
