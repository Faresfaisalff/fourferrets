// "My Trips" follows the contract: a trip from a booking is seen only by the account its contract is linked to NOW
// (not one it was unlinked from); trips staff added to an account stay with it. Fake data only: the seeded
// ZZTEST contract, client and trip, plus zz_e2e_p7other; the contract is linked back to the test client after.
const path = require('path');
const { test, expect } = require('@playwright/test');
const db = require('../support/db');
const { run } = require('../support/login');

const BE = path.join(__dirname, '..', '..', 'backend');
const need = (m) => require(path.join(BE, 'node_modules', m));
const model = (name) => require(path.join(BE, 'models', name));
const API = 'http://localhost:5000/api';
const OTHER = 'zz_e2e_p7other';
const PW = 'Zz!e2e-' + Math.random().toString(36).slice(2, 10) + 'A1';
const login = async (username, password) => (await (await fetch(API + '/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username, password }) })).json()).token;
const myTrips = async (token) => (await (await fetch(API + '/me/trips', { headers: { Authorization: 'Bearer ' + token } })).json());
const ids = (list) => list.map((t) => String(t._id));

test.describe.configure({ mode: 'serial' });
test.setTimeout(90000);
let tokens = {}, bookingTrip, manualTrip, reservation;
test.beforeAll(async () => {
  await db.connect();
  await db.resetBookings();
  await model('Trip').deleteMany({ username: { $in: [db.CLIENT, OTHER] } });
  await model('User').deleteOne({ username: OTHER });
  await model('User').create({ username: OTHER, role: 'client', name: 'ZZ E2E Other Client', passwordHash: await need('bcryptjs').hash(PW, 10), fromContract: true });
  await db.makeBooking(run().tripId);
  reservation = await model('Reservation').findOne({ contractNo: db.CONTRACT });
  expect(await require(path.join(BE, 'lib', 'bookingCore')).confirmReservation(reservation)).toBe(true);
  bookingTrip = await model('Trip').findOne({ reservationId: reservation._id }).lean();
  manualTrip = await model('Trip').create({ username: db.CLIENT, destination: 'ZZ staff-added trip', start: '2027-03-01', end: '2027-03-05', contractNo: '' });
  tokens = { client: await login(db.CLIENT, run().passwords[db.CLIENT]), other: await login(OTHER, PW) };
});
test.afterAll(async () => {
  await db.connect();
  await model('Contract').updateOne({ contractNo: db.CONTRACT }, { $set: { username: db.CLIENT } });
  await model('Trip').deleteMany({ username: { $in: [db.CLIENT, OTHER] } });
  await db.resetBookings();
  await model('User').deleteOne({ username: OTHER });
  await db.disconnect();
});

test('a confirmed booking\'s trip notes its booking and contract', () => {
  expect(bookingTrip).toBeTruthy();
  expect(bookingTrip.contractNo).toBe(db.CONTRACT);
  expect(bookingTrip.username).toBe(db.CLIENT);
});

test('unlinked: the old account no longer sees the contract\'s trip, keeps its own; the new account sees it', async () => {
  expect(ids(await myTrips(tokens.client))).toEqual(expect.arrayContaining([String(bookingTrip._id), String(manualTrip._id)]));
  expect(ids(await myTrips(tokens.other))).not.toContain(String(bookingTrip._id));

  await model('Contract').updateOne({ contractNo: db.CONTRACT }, { $unset: { username: 1 } });   // unlinked
  const after = ids(await myTrips(tokens.client));
  expect(after).not.toContain(String(bookingTrip._id));                                          // the travellers' names go with it
  expect(after).toContain(String(manualTrip._id));                                               // added by staff: stays

  await model('Contract').updateOne({ contractNo: db.CONTRACT }, { $set: { username: OTHER } });  // linked to the right person
  expect(ids(await myTrips(tokens.other))).toContain(String(bookingTrip._id));
  expect(ids(await myTrips(tokens.client))).not.toContain(String(bookingTrip._id));
  await model('Contract').updateOne({ contractNo: db.CONTRACT }, { $set: { username: db.CLIENT } });
});

test('an older trip (before trips noted their booking) is matched once at start-up', async () => {
  const T = model('Trip');
  await T.updateOne({ _id: bookingTrip._id }, { $unset: { reservationId: 1, contractNo: 1 } });
  await T.updateOne({ _id: manualTrip._id }, { $unset: { contractNo: 1 } });
  // an earlier booking with the same account, place and dates but other travellers: must not take this trip
  const src = (await model('Reservation').findById(reservation._id)).toObject();
  delete src._id; delete src.activeKey; delete src.id;
  const decoy = await model('Reservation').create({ ...src, travelers: [{ name: 'ZZ Someone Else', age: 'adult' }], createdAt: new Date(Date.now() - 864e5) });
  await require(path.join(BE, 'lib', 'bookingCore')).linkOldTrips();
  await model('Reservation').deleteOne({ _id: decoy._id });
  const b = await T.findById(bookingTrip._id).lean(), m = await T.findById(manualTrip._id).lean();
  expect(String(b.reservationId)).toBe(String(reservation._id));
  expect(b.contractNo).toBe(db.CONTRACT);
  expect(m.contractNo).toBe('');                                                                 // no booking: noted as none

  // two bookings with the same travellers on different contracts: can't tell which, so hidden from everyone
  await T.updateOne({ _id: bookingTrip._id }, { $unset: { reservationId: 1, contractNo: 1 } });
  const twin = await model('Reservation').create({ ...src, contractNo: 'ZZTEST-E2E-TWIN', createdAt: new Date(Date.now() - 864e5) });
  await require(path.join(BE, 'lib', 'bookingCore')).linkOldTrips();
  await model('Reservation').deleteOne({ _id: twin._id });
  expect((await T.findById(bookingTrip._id).lean()).linkPending).toBe(true);
  expect(ids(await myTrips(tokens.client))).not.toContain(String(bookingTrip._id));
  await T.updateOne({ _id: bookingTrip._id }, { $set: { reservationId: reservation._id, contractNo: db.CONTRACT }, $unset: { linkPending: 1 } });

  // one booking, but the note names other travellers: hidden; a staff-style trip with the same place and dates: hidden too
  const wrong = await T.create({ ...bookingTrip, _id: undefined, notes: 'Booked by our team for you. Travellers: ZZ Nobody.' });
  const staffSame = await T.create({ username: db.CLIENT, destination: bookingTrip.destination, start: bookingTrip.start, end: bookingTrip.end, notes: 'ZZ added by staff' });
  await T.updateMany({ _id: { $in: [wrong._id, staffSame._id] } }, { $unset: { reservationId: 1, contractNo: 1 } });
  await T.updateOne({ _id: bookingTrip._id }, { $unset: { reservationId: 1 } });        // the booking is free to take
  await require(path.join(BE, 'lib', 'bookingCore')).linkOldTrips();
  expect((await T.findById(wrong._id).lean()).linkPending).toBe(true);
  const st = await T.findById(staffSame._id).lean();
  expect(st.linkPending).toBe(true); expect(st.reservationId).toBeUndefined();     // same place and dates as a booking: unclear, hidden
  await T.deleteMany({ _id: { $in: [wrong._id, staffSame._id] } });
  await T.updateOne({ _id: bookingTrip._id }, { $set: { reservationId: reservation._id } });
});

test('staff without contract access see the client\'s trips without contract numbers', async () => {
  const cs = await login(db.CS, run().passwords[db.CS]);              // client access, not "link"
  const page = await (await fetch(`${API}/clients/${db.CLIENT}`, { headers: { Authorization: 'Bearer ' + cs } })).json();
  expect(page.contracts).toBeUndefined();
  expect(page.trips.length).toBeGreaterThan(0);
  for (const t of page.trips) { expect(t).not.toHaveProperty('contractNo'); expect(t).not.toHaveProperty('reservationId'); }
});

test('staff delete a trip only from the page of the client who sees it', async () => {
  const cs = await login(db.CS, run().passwords[db.CS]);
  const del = (client, id) => fetch(`${API}/clients/${client}/trips/${id}`, { method: 'DELETE', headers: { Authorization: 'Bearer ' + cs } });
  const spare = await model('Trip').create({ username: db.CLIENT, destination: 'ZZ spare trip', start: '2027-04-01', end: '2027-04-03', contractNo: '' });
  expect((await del(OTHER, spare._id)).status).toBe(200);
  expect(await model('Trip').exists({ _id: spare._id })).toBeTruthy();       // under another client's page: nothing happens
  expect((await del(db.CLIENT, spare._id)).status).toBe(200);
  expect(await model('Trip').exists({ _id: spare._id })).toBeFalsy();
});

test('cancelling the booking removes exactly its trip', async () => {
  const { cancelBooking } = require(path.join(BE, 'lib', 'bookingCore'));
  const r = await model('Reservation').findById(reservation._id);
  expect(await cancelBooking(r, 'e2e', 'test')).toBe(true);
  expect(await model('Trip').exists({ _id: bookingTrip._id })).toBeFalsy();
  expect(await model('Trip').exists({ _id: manualTrip._id })).toBeTruthy();
});

test('deleting an account removes its trips, not the trip of a contract now linked to someone else', async () => {
  const T = model('Trip');
  const theirs = await T.create({ username: OTHER, destination: 'ZZ old booking trip', start: '2027-05-01', end: '2027-05-03', contractNo: db.CONTRACT }); // contract linked to the test client
  const own = await T.create({ username: OTHER, destination: 'ZZ own trip', start: '2027-06-01', end: '2027-06-03', contractNo: '' });
  const loose = await T.create({ username: OTHER, destination: 'ZZ unlinked trip', start: '2027-07-01', end: '2027-07-03', contractNo: 'ZZTEST-E2E-NOBODY' });
  const r = await fetch(API + '/me', { method: 'DELETE', headers: { Authorization: 'Bearer ' + tokens.other, 'Content-Type': 'application/json' }, body: JSON.stringify({ password: PW }) });
  expect(r.status).toBe(200);
  expect(await T.exists({ _id: own._id })).toBeFalsy();
  expect(await T.exists({ _id: loose._id })).toBeFalsy();                                        // contract linked to no one: deleted too
  expect((await T.findById(theirs._id).lean()).username).toBe(db.CLIENT);                        // now the contract owner's
  await T.deleteOne({ _id: theirs._id });
});
