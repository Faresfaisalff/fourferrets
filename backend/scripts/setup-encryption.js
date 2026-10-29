// Turn on encryption of client data (run once):  node scripts/setup-encryption.js
//  1. makes the data key (backend/secrets/data.key) if there is none
//  2. makes a backup of the database first
//  3. encrypts the personal data already in the database (contracts, accounts, bookings, chat,
//     messages, Hajj applications, trips, rooms) and adds the lookup fingerprints
//  4. encrypts the uploaded ID papers / photos and the older backup files
// Safe to run again: anything already encrypted is left as it is.
//
// KEEP A COPY OF backend/secrets/data.key SOMEWHERE SAFE (USB in a drawer, password manager).
// WITHOUT IT THE DATA CAN NEVER BE READ AGAIN — not even by us.
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const mongoose = require('mongoose');
const dc = require('../lib/dataCrypto');

(async () => {
  // 1) the key
  if (!dc.enabled()) {
    fs.mkdirSync(path.dirname(dc.KEY_FILE), { recursive: true });
    fs.writeFileSync(dc.KEY_FILE, crypto.randomBytes(32).toString('hex') + '\n', { mode: 0o600, flag: 'wx' });
    dc.loadKey();
    console.log('New data key made: backend/secrets/data.key  ← copy this file somewhere safe NOW.');
  } else console.log('Data key found.');

  await mongoose.connect(process.env.MONGODB_URI);
  const models = ['Contract', 'User', 'Reservation', 'ChatMessage', 'Message', 'HajjApplication', 'Trip', 'Room']
    .map((m) => require('../models/' + m));

  // 2) backup first (the backup file itself is encrypted)
  const { runBackup } = require('../lib/backup');
  const b = await runBackup();
  console.log(`Backup made first: backups/${b.file} (${b.documents} records)`);

  // 3) the records
  for (const Model of models) {
    const col = Model.collection;
    let changed = 0, seen = 0, ops = [];
    for await (const raw of col.find()) {
      seen++;
      const before = JSON.stringify(raw);
      const doc = Model.encryptPlain(JSON.parse(JSON.stringify(raw), (k, v) => v)); // copy, then encrypt
      // keep the original ids/dates types: only replace the fields that changed
      const set = {};
      for (const f of Model.encryptedFields.map((p) => p.split('.')[0])) if (doc[f] !== undefined && JSON.stringify(doc[f]) !== JSON.stringify(raw[f])) set[f] = restoreTypes(doc[f], raw[f]);
      if (doc.emailFp !== undefined && doc.emailFp !== raw.emailFp) set.emailFp = doc.emailFp;
      if (Object.keys(set).length && JSON.stringify(set) !== '{}' && before) { ops.push({ updateOne: { filter: { _id: raw._id }, update: { $set: set } } }); changed++; }
      if (ops.length >= 500) { await col.bulkWrite(ops, { ordered: false }); ops = []; }
    }
    if (ops.length) await col.bulkWrite(ops, { ordered: false });
    console.log(`${Model.modelName}: ${changed} of ${seen} encrypted`);
  }

  // 4) files: uploaded papers and older backups
  let files = 0;
  const encFile = (full) => { const buf = fs.readFileSync(full); if (!dc.isEncBuffer(buf)) { fs.writeFileSync(full, dc.encBuffer(buf)); files++; } };
  const walkDir = (dir) => { if (!fs.existsSync(dir)) return; for (const e of fs.readdirSync(dir, { withFileTypes: true })) { const p = path.join(dir, e.name); if (e.isDirectory()) walkDir(p); else encFile(p); } };
  walkDir(path.join(__dirname, '..', 'private-uploads'));
  walkDir(path.join(__dirname, '..', 'backups'));
  console.log(`Files encrypted: ${files}`);

  await mongoose.disconnect();
  console.log('\nDone. Restart the server. Keep a copy of backend/secrets/data.key somewhere safe.');
})().catch((e) => { console.error('Setup failed:', e.message); process.exit(1); });

// The JSON copy turned ObjectIds/Dates inside sub-documents into strings: put the originals back.
function restoreTypes(val, orig) {
  if (orig instanceof Date || (orig && orig._bsontype)) return orig;
  if (Array.isArray(val) && Array.isArray(orig)) return val.map((v, i) => restoreTypes(v, orig[i]));
  if (val && typeof val === 'object' && orig && typeof orig === 'object') {
    const out = {};
    for (const k of Object.keys(val)) out[k] = restoreTypes(val[k], orig[k]);
    return out;
  }
  return val;
}
