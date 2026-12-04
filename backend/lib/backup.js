// Daily database backups: every collection written to backend/backups/backup-YYYY-MM-DD-HHmm.ndjson.gz
// (one line per document, in MongoDB's extended JSON so ids and dates come back exactly).
// Checked at start-up and every hour; a new backup is made when the newest one is a day old
// (BACKUP_EVERY_HOURS). The last 30 are kept (BACKUP_KEEP). The Admin can also make one now and
// download them (routes/backups.js). On the live server deploy/offsite-backup.sh copies them away.
// Uploaded files (offer pictures, trip photos, private papers) are folders, not in the database:
// copy backend/uploads and backend/private-uploads along with these files.

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const mongoose = require('mongoose');

const DIR = path.join(__dirname, '..', 'backups');
const KEEP = Math.max(3, parseInt(process.env.BACKUP_KEEP, 10) || 30);
const EVERY_MS = Math.max(1, parseFloat(process.env.BACKUP_EVERY_HOURS) || 24) * 60 * 60 * 1000;
const NAME_RX = /^backup-\d{4}-\d{2}-\d{2}-\d{4}\.ndjson\.gz$/;
let running = null;

function listBackups() {
  if (!fs.existsSync(DIR)) return [];
  return fs.readdirSync(DIR).filter((f) => NAME_RX.test(f)).map((f) => {
    const st = fs.statSync(path.join(DIR, f));
    return { file: f, size: st.size, createdAt: st.mtime };
  }).sort((a, b) => b.createdAt - a.createdAt);
}

async function writeBackup() {
  await fs.promises.mkdir(DIR, { recursive: true });
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  const file = `backup-${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}.ndjson.gz`;
  const tmp = path.join(DIR, file + '.part');
  const { EJSON } = mongoose.mongo.BSON;
  const gz = zlib.createGzip();
  const out = fs.createWriteStream(tmp, { mode: 0o600 }); // readable by the server's own user only, until encrypted
  // A write error (disk full, no permission) must fail this backup, never crash the server.
  let failed = null;
  const finished = new Promise((resolve, reject) => {
    const fail = (e) => { failed = failed || e; reject(e); };
    gz.on('error', fail); out.on('error', fail); out.on('finish', resolve);
  });
  finished.catch(() => {}); // handled below
  gz.pipe(out);
  const write = (line) => new Promise((resolve, reject) => {
    if (failed) return reject(failed);
    if (gz.write(line + '\n')) return resolve();
    gz.once('drain', resolve);
    finished.catch(reject);
  });
  let count = 0;
  try {
    const db = mongoose.connection.db;
    const collections = (await db.listCollections().toArray()).map((c) => c.name).filter((n) => !n.startsWith('system.'));
    await write(JSON.stringify({ backup: 'four-ferrets', createdAt: d.toISOString(), collections }));
    for (const name of collections) {
      for await (const doc of db.collection(name).find()) {
        await write(JSON.stringify({ c: name, d: EJSON.serialize(doc) }));
        count++;
      }
    }
    gz.end();
    await finished;
  } catch (e) {
    gz.destroy(); out.destroy();
    await fs.promises.unlink(tmp).catch(() => {});
    throw e;
  }
  // The whole file is encrypted with the data key (lib/dataCrypto.js); restore with scripts/restore-backup.js.
  const { encBuffer } = require('./dataCrypto');
  await fs.promises.writeFile(path.join(DIR, file), encBuffer(await fs.promises.readFile(tmp)), { mode: 0o600 });
  await fs.promises.chmod(path.join(DIR, file), 0o600).catch(() => {}); // also when a file of that name was already there
  await fs.promises.unlink(tmp);
  // Keep only the newest few.
  listBackups().slice(KEEP).forEach((b) => fs.promises.unlink(path.join(DIR, b.file)).catch(() => {}));
  return { file, documents: count };
}

/** Make a backup now (one at a time). */
function runBackup() {
  if (!running) running = writeBackup().finally(() => { running = null; });
  return running;
}

async function backupIfDue() {
  const newest = listBackups()[0];
  if (newest && Date.now() - newest.createdAt.getTime() < EVERY_MS) return null;
  const r = await runBackup();
  console.log(`Backup written: ${r.file} (${r.documents} documents)`);
  return r;
}

/** A backup cut short (server stopped half way) leaves its unencrypted .part file: remove it. */
function removeLeftovers() {
  if (running || !fs.existsSync(DIR)) return;
  for (const f of fs.readdirSync(DIR)) if (f.endsWith('.ndjson.gz.part')) fs.promises.unlink(path.join(DIR, f)).catch(() => {});
}

function startAutoBackups() {
  removeLeftovers();
  const tick = () => backupIfDue().catch((e) => console.error('Backup failed:', e.message));
  setTimeout(tick, 60 * 1000); // a minute after start-up, then every hour
  setInterval(tick, 60 * 60 * 1000).unref();
}

module.exports = { DIR, NAME_RX, KEEP, listBackups, runBackup, startAutoBackups };
