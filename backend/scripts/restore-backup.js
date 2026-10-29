// Restore the database from a backup made by lib/backup.js.
// WARNING: this REPLACES every collection that is in the backup with the backup's copy.
//
//   node scripts/restore-backup.js backups/backup-2026-10-24-1500.ndjson.gz          (shows what's inside)
//   node scripts/restore-backup.js backups/backup-2026-10-24-1500.ndjson.gz --yes    (restores it)
require('dotenv').config();
const fs = require('fs');
const zlib = require('zlib');
const readline = require('readline');
const mongoose = require('mongoose');

(async () => {
  const [file, confirm] = process.argv.slice(2);
  if (!file || !fs.existsSync(file)) { console.log('Give the backup file: node scripts/restore-backup.js backups/<file>.ndjson.gz [--yes]'); process.exit(1); }
  const { EJSON } = mongoose.mongo.BSON;
  // Backups are encrypted with the data key (DATA_KEY or secrets/data.key); older ones are plain.
  const { Readable } = require('stream');
  const { decBuffer } = require('../lib/dataCrypto');
  const raw = decBuffer(fs.readFileSync(file));
  const lines = readline.createInterface({ input: Readable.from([raw]).pipe(zlib.createGunzip()), crlfDelay: Infinity });
  const byCollection = new Map();
  let header = null;
  for await (const line of lines) {
    if (!line.trim()) continue;
    const row = JSON.parse(line);
    if (row.backup) { header = row; continue; }
    if (!byCollection.has(row.c)) byCollection.set(row.c, []);
    byCollection.get(row.c).push(EJSON.deserialize(row.d));
  }
  console.log(`Backup made ${header ? header.createdAt : '(unknown date)'}:`);
  for (const [name, docs] of byCollection) console.log(`  ${name}: ${docs.length} documents`);
  if (confirm !== '--yes') { console.log('\nNothing changed. Add --yes to replace these collections with the backup.'); return; }
  await mongoose.connect(process.env.MONGODB_URI);
  const db = mongoose.connection.db;
  for (const [name, docs] of byCollection) {
    await db.collection(name).deleteMany({});
    for (let i = 0; i < docs.length; i += 1000) await db.collection(name).insertMany(docs.slice(i, i + 1000), { ordered: false });
    console.log(`Restored ${name} (${docs.length})`);
  }
  await mongoose.disconnect();
})().catch((e) => { console.error('Restore failed:', e.message); process.exit(1); });
