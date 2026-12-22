// Hajj papers of open applications (registered / won / booked) are deleted 30 days after Hajj of the season's
// Hijri year (13 Dhul-Hijjah, Umm al-Qura). Fake data only: "ZZTEST" seasons and applications, removed after.
const fs = require('fs');
const path = require('path');
const { test, expect } = require('@playwright/test');
const db = require('../support/db');

const BE = path.join(__dirname, '..', '..', 'backend');
const need = (m) => require(path.join(BE, 'node_modules', m));
const model = (name) => require(path.join(BE, 'models', name));
const SEASONS = { past: '1447 / 2026 ZZTEST', future: '1448 / 2027 ZZTEST', none: 'ZZTEST no hijri' };
const EDITOR = 'zz_e2e_hjseasons';
const PW = 'Zz!e2e-' + Math.random().toString(36).slice(2, 10) + 'A1';
const png = Buffer.from('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d49444154789c63f8cfc0f01f0005000201e2b9d3420000000049454e44ae426082', 'hex');

let apps = {};
test.describe.configure({ mode: 'serial' });
test.setTimeout(90000);
test.beforeAll(async () => {
  await db.connect();
  await cleanup();
  let n = 0;
  for (const [key, year] of Object.entries(SEASONS)) {
    const s = await model('HajjSeason').create({ title: { en: 'ZZTEST', ar: 'ZZTEST' }, year, active: false });
    for (const status of ['won', 'registered']) {
      const a = await model('HajjApplication').create({ appNo: `ZZTEST-HJ-${++n}`, seasonId: s._id, type: 'lottery', status, applicants: [{ name: 'ZZ E2E Hajj Person' }] });
      const saved = await require(path.join(BE, 'lib', 'privateDocs')).save('hajj', a._id, { buffer: png, size: png.length });
      await model('HajjApplication').updateOne({ _id: a._id }, { $set: { documents: [{ person: 0, kind: 'photo', ...saved, uploadedBy: 'e2e' }] } });
      apps[key + '-' + status] = String(a._id);
    }
  }
});
async function cleanup() {
  const seasons = await model('HajjSeason').find({ year: /ZZTEST/ }).select('_id').lean();
  for (const a of await model('HajjApplication').find({ appNo: /^ZZTEST-HJ-/ }).select('_id').lean()) {
    await fs.promises.rm(path.join(BE, 'private-uploads', 'hajj', String(a._id)), { recursive: true, force: true });
  }
  await model('HajjApplication').deleteMany({ appNo: /^ZZTEST-HJ-/ });
  await model('HajjSeason').deleteMany({ _id: { $in: seasons.map((s) => s._id) }, year: { $in: [...Object.values(SEASONS), 'ZZTEST 2027'] } });
  await model('User').deleteOne({ username: EDITOR });
  await require(path.join(BE, 'lib', 'permissions')).removeAccess(EDITOR);
}
test.afterAll(async () => { await db.connect(); await cleanup(); await db.disconnect(); });

test('13 Dhul-Hijjah is worked out from the Hijri year', () => {
  const { hijriYearOf, hajjEndDay } = require(path.join(BE, 'lib', 'paperRetention'));
  expect(hijriYearOf('1448 / 2027')).toBe(1448);
  expect(hijriYearOf('حج ١٤٤٩ هـ')).toBe(1449);
  expect(hijriYearOf('2027')).toBe(null);                       // a Gregorian year alone is not enough
  expect(hijriYearOf('1447 / 1448')).toBe(null);                // two Hijri years: unclear, refused
  expect(hajjEndDay(1447)).toBe('2026-05-30');                   // Eid al-Adha 1447 was 27 May 2026
  expect(hajjEndDay(1448)).toBe('2027-05-19');
});

test('papers of open applications go 30 days after Hajj; future Hajj and no Hijri year keep them', async () => {
  const { removeDuePapers } = require(path.join(BE, 'lib', 'paperRetention'));
  const A = model('HajjApplication');
  const docs = async (k) => (await A.findById(apps[k]).lean()).documents.length;
  const folder = (k) => path.join(BE, 'private-uploads', 'hajj', apps[k]);
  // 13 Dhul-Hijjah 1447 = 2026-05-30: on 2026-06-25 (26 days later) nothing goes yet
  await removeDuePapers(new Date('2026-06-25T12:00:00Z'));
  expect(await docs('past-won')).toBe(1);
  // on 2026-07-01 (32 days later) the 1447 papers go, won and registered alike
  await removeDuePapers(new Date('2026-07-01T12:00:00Z'));
  for (const k of ['past-won', 'past-registered']) {
    expect(await docs(k)).toBe(0);
    expect(fs.existsSync(folder(k))).toBe(false);
    expect((await A.findById(apps[k]).lean()).papersRemovedAt).toBeTruthy();
  }
  for (const k of ['future-won', 'future-registered', 'none-won', 'none-registered']) {
    expect(await docs(k)).toBe(1);
    expect(fs.existsSync(folder(k))).toBe(true);
  }
});

test('a season can only be saved with its Hijri year', async () => {
  await model('User').create({ username: EDITOR, role: 'staff', name: 'ZZ E2E Hajj seasons', passwordHash: await need('bcryptjs').hash(PW, 10), fromContract: true });
  await db.setAccess(EDITOR, { hajjSeasons: true, hajj: true });
  await new Promise((r) => setTimeout(r, 16000)); // the server re-reads access every 15 seconds
  const API = 'http://localhost:5000/api';
  const token = (await (await fetch(API + '/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: EDITOR, password: PW }) })).json()).token;
  const save = (year) => fetch(API + '/hajj/seasons', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token }, body: JSON.stringify({ year, title: { en: 'ZZTEST', ar: 'ZZTEST' }, active: false }) });
  const bad = await save('ZZTEST 2027');
  expect(bad.status).toBe(400);
  expect((await bad.json()).error).toMatch(/Hijri year/);
  const good = await save('1448 / 2027 ZZTEST');
  expect(good.status).toBe(201);
  const season = await good.json();

  // its year can't be changed to one whose Hajj is long over while it holds papers (they'd be deleted at once)
  const a = await model('HajjApplication').create({ appNo: 'ZZTEST-HJ-99', seasonId: season._id, type: 'lottery', status: 'won', applicants: [{ name: 'ZZ E2E Hajj Person' }],
    documents: [{ person: 0, kind: 'photo', file: 'zz-not-a-file.png', mime: 'image/png', uploadedBy: 'e2e' }] });
  const edit = (year) => fetch(API + '/hajj/seasons/' + season._id, { method: 'PUT', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token }, body: JSON.stringify({ year, title: { en: 'ZZTEST', ar: 'ZZTEST' }, active: false }) });
  const back = await edit('1440 / 2019 ZZTEST');
  expect(back.status).toBe(400);
  expect((await back.json()).error).toMatch(/delete this season/);
  expect((await edit('1447 / 1448 ZZTEST')).status).toBe(400);                 // two Hijri years
  expect((await edit('1449 / 2028 ZZTEST')).status).toBe(200);                 // a later Hajj is fine
  await new Promise((r) => setTimeout(r, 500));
  const log = await model('AuditLog').findOne({ action: 'hajj.seasonYear', target: String(season._id) }).lean();
  expect(log.by).toBe(EDITOR);
  expect(log.detail).toBe('1448 / 2027 ZZTEST -> 1449 / 2028 ZZTEST');
  expect((await model('HajjApplication').findById(a._id).lean()).documents).toHaveLength(1);
  await model('HajjSeason').updateOne({ _id: season._id }, { $set: { year: '1448 / 2027 ZZTEST' } });  // for the clean-up
  await model('AuditLog').deleteMany({ by: EDITOR });
});
