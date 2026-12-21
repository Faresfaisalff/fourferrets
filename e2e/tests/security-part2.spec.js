// Security check part 2 (papers and uploads): the four fixes, checked through the real server.
// Fake accounts, the fake contract and the fake trip only (zz_e2e_*, ZZTEST-E2E-1, ZZTEST E2E trip).
const fs = require('fs');
const path = require('path');
const { test, expect } = require('@playwright/test');
const { loginAs, run } = require('../support/login');
const db = require('../support/db');

const BE = path.join(__dirname, '..', '..', 'backend');
const model = (name) => require(path.join(BE, 'models', name));
const day = (n) => new Date(Date.now() + n * 864e5).toLocaleDateString('en-CA');

test.describe.configure({ mode: 'serial' });
test.afterAll(async () => {
  await db.connect();
  await model('Contract').updateOne({ contractNo: db.CONTRACT }, { $set: { username: db.CLIENT } }); // linked back, whatever happened
  await db.resetBookings();
  await db.disconnect();
});

const call = (page, p, opts = {}) => page.evaluate(async ([p, o]) => {
  const { api } = await import('/js/core/api.js');
  try { return { ok: true, body: await api(p, o) }; } catch (e) { return { ok: false, status: e.status, error: e.message }; }
}, [p, opts]);
/** The paper itself, fetched with this login: status and the sandbox header. */
const fetchPaper = (page, p) => page.evaluate(async (p) => {
  const { API_BASE } = await import('/js/core/api.js');
  const { getToken } = await import('/js/core/session.js');
  const r = await fetch(API_BASE + p, { credentials: 'include', headers: getToken() ? { Authorization: 'Bearer ' + getToken() } : {} });
  return { status: r.status, csp: r.headers.get('content-security-policy') };
}, p);

let booking, docId;
async function bookingWithPaper() {
  await db.resetBookings();
  await db.makeBooking(run().tripId);
  const r = await model('Reservation').findOne({ contractNo: db.CONTRACT });
  const png = Buffer.from('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d49444154789c63f8cfc0f01f0005000201e2b9d3420000000049454e44ae426082', 'hex');
  const saved = await require(path.join(BE, 'lib', 'privateDocs')).save('bookings', r._id, { buffer: png, size: png.length });
  r.documents = [{ person: 0, kind: 'photo', ...saved, uploadedBy: 'e2e' }];
  await r.save();
  return { id: String(r._id), doc: String(r.documents[0]._id) };
}

test('2.1 + 2.2 an account the contract was unlinked from no longer sees its bookings or papers', async ({ page }) => {
  await db.connect();
  ({ id: booking, doc: docId } = await bookingWithPaper());
  await loginAs(page, db.CLIENT);
  // linked: the client sees the paper, sent with the sandbox header
  const before = await fetchPaper(page, `/booking-docs/${booking}/${docId}`);
  expect(before.status).toBe(200);
  // the header, read outside the page (a page script can't see headers from another address)
  const apiBase = await page.evaluate(async () => (await import('/js/core/api.js')).API_BASE);
  const direct = await page.request.get(new URL(apiBase + `/booking-docs/${booking}/${docId}`, page.url()).href);
  expect(direct.status()).toBe(200);
  expect(direct.headers()['content-security-policy']).toBe('sandbox');
  expect((await call(page, '/me/reservations')).body.some((r) => r._id === booking)).toBe(true);

  // unlinked (as if it had been linked to the wrong person): nothing of it any more
  await model('Contract').updateOne({ contractNo: db.CONTRACT }, { $unset: { username: 1 } });
  expect((await fetchPaper(page, `/booking-docs/${booking}/${docId}`)).status).toBe(404);
  expect((await call(page, `/booking-docs/${booking}`)).status).toBe(404);
  expect((await call(page, '/me/reservations')).body.some((r) => r._id === booking)).toBe(false);

  await model('Contract').updateOne({ contractNo: db.CONTRACT }, { $set: { username: db.CLIENT } });
  expect((await fetchPaper(page, `/booking-docs/${booking}/${docId}`)).status).toBe(200);
});

test('2.3 papers are deleted 30 days after the trip, not before', async () => {
  await db.connect();
  const { removeDuePapers } = require(path.join(BE, 'lib', 'paperRetention'));
  const folder = path.join(BE, 'private-uploads', 'bookings', booking);
  const R = model('Reservation');
  await R.updateOne({ _id: booking }, { $set: { end: day(-20) } });               // ended 20 days ago: kept
  await removeDuePapers();
  expect((await R.findById(booking).lean()).documents).toHaveLength(1);
  expect(fs.existsSync(folder)).toBe(true);
  await R.updateOne({ _id: booking }, { $set: { end: day(-31) } });               // ended 31 days ago: deleted
  await removeDuePapers();
  const after = await R.findById(booking).lean();
  expect(after.documents).toHaveLength(0);
  expect(after.papersRemovedAt).toBeTruthy();
  expect(fs.existsSync(folder)).toBe(false);
});

test('2.4 a published picture loses its hidden details but keeps which way up it goes', async ({ page }) => {
  const { stripImageMeta, orientationOf } = require(path.join(BE, 'lib', 'imageMeta'));
  await page.setContent('<canvas id=c width=40 height=20></canvas>');
  const pic = async (type) => Buffer.from(await page.evaluate((t) => { const c = document.getElementById('c'), x = c.getContext('2d'); x.fillStyle = '#c33'; x.fillRect(0, 0, 40, 20); return c.toDataURL(t).split(',')[1]; }, type), 'base64');
  const width = (buf, mime) => page.evaluate(async ([d, m]) => { const i = new Image(); i.src = `data:${m};base64,${d}`; await i.decode(); return i.naturalWidth; }, [buf.toString('base64'), mime]);
  // a fake EXIF block: turned sideways (6), a GPS entry and a text standing for a place
  const t = Buffer.alloc(8 + 2 + 24 + 4 + 12);
  t.write('II', 0, 'latin1'); t.writeUInt16LE(42, 2); t.writeUInt32LE(8, 4); t.writeUInt16LE(2, 8);
  t.writeUInt16LE(0x0112, 10); t.writeUInt16LE(3, 12); t.writeUInt32LE(1, 14); t.writeUInt16LE(6, 18);
  t.writeUInt16LE(0x8825, 22); t.writeUInt16LE(4, 24); t.writeUInt32LE(1, 26); t.writeUInt32LE(38, 30);
  t.write('SECRETPLACE', 38, 'latin1');
  const ex = Buffer.concat([Buffer.from('Exif\0\0', 'latin1'), t]);
  const jpg = await pic('image/jpeg');
  const dirty = Buffer.concat([jpg.slice(0, 2), Buffer.from([0xff, 0xe1, (ex.length + 2) >> 8, (ex.length + 2) & 255]), ex, jpg.slice(2)]);
  const clean = stripImageMeta(dirty, 'image/jpeg');
  expect(clean.includes('SECRETPLACE')).toBe(false);
  expect(orientationOf(clean.slice(clean.indexOf(Buffer.from('Exif\0\0', 'latin1'))))).toBe(6);
  expect(await width(clean, 'image/jpeg')).toBe(20);                              // still shows, turned as before
  // PNG with a text note, WEBP with an EXIF block
  const png = await pic('image/png'), note = Buffer.from('CommentSECRETPLACE', 'latin1'), ch = Buffer.alloc(12 + note.length);
  ch.writeUInt32BE(note.length, 0); ch.write('tEXt', 4, 'latin1'); note.copy(ch, 8);
  const cpng = stripImageMeta(Buffer.concat([png.slice(0, png.length - 12), ch, png.slice(png.length - 12)]), 'image/png');
  expect(cpng.includes('SECRETPLACE')).toBe(false);
  expect(await width(cpng, 'image/png')).toBe(40);
  const webp = await pic('image/webp'), exc = Buffer.alloc(8 + ex.length + (ex.length % 2));
  exc.write('EXIF', 0, 'latin1'); exc.writeUInt32LE(ex.length, 4); ex.copy(exc, 8);
  const dw = Buffer.concat([webp, exc]); dw.writeUInt32LE(dw.length - 8, 4);
  const cw = stripImageMeta(dw, 'image/webp');
  expect(cw.includes('SECRETPLACE')).toBe(false);
  expect(await width(cw, 'image/webp')).toBe(40);
  expect(stripImageMeta(Buffer.from('not a picture'), 'image/jpeg')).toBeNull();
  // data a phone adds after the picture (a motion photo's video) and an extra-pictures block (APP2 "MPF") go too
  const mpf = Buffer.from('MPF\0SECRETPLACE', 'latin1');
  const withMore = Buffer.concat([dirty.slice(0, 2), Buffer.from([0xff, 0xe2, 0, mpf.length + 2]), mpf, dirty.slice(2), Buffer.from('MOTIONVIDEOSECRETPLACE', 'latin1')]);
  const cleanMore = stripImageMeta(withMore, 'image/jpeg');
  expect(cleanMore.includes('SECRETPLACE')).toBe(false);
  expect(cleanMore.slice(-2).equals(Buffer.from([0xff, 0xd9]))).toBe(true);
  expect(await width(cleanMore, 'image/jpeg')).toBe(20);
  // GIF: its comment goes, the picture stays
  const gif = Buffer.from('47494638396101000100800000000000ffffff21f90401000000002c00000000010001000002024401003b', 'hex');
  const comment = Buffer.concat([Buffer.from([0x21, 0xfe, 11]), Buffer.from('SECRETPLACE', 'latin1'), Buffer.from([0])]);
  const dgif = Buffer.concat([gif.slice(0, 19), comment, gif.slice(19)]);
  const cgif = stripImageMeta(dgif, 'image/gif');
  expect(cgif.includes('SECRETPLACE')).toBe(false);
  expect(cgif.equals(gif)).toBe(true);
  expect(await width(cgif, 'image/gif')).toBe(1);
  expect(stripImageMeta(dgif.slice(0, 30), 'image/gif')).toBeNull();                 // a GIF cut off midway is refused
});
