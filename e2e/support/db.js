// Test data for the end-to-end tests: made before the tests, removed after.
// Safety:
//  - only runs against a database on this computer (mongodb://localhost or 127.0.0.1), never production;
//  - everything it makes is marked: contract numbers start with ZZTEST-E2E-, usernames with zz_e2e_,
//    the trip is called "ZZTEST E2E trip"; clean-up deletes only records with those marks.
const path = require('path');
const crypto = require('crypto');
const BE = path.join(__dirname, '..', '..', 'backend');
const need = (m) => require(path.join(BE, 'node_modules', m));
need('dotenv').config({ path: path.join(BE, '.env') });
const mongoose = need('mongoose');
const bcrypt = need('bcryptjs');

const CONTRACT = 'ZZTEST-E2E-1';
const CLIENT = 'zz_e2e_client';
const STAFF = 'zz_e2e_staff';
const NOACCESS = 'zz_e2e_noaccess';   // an employee the Admin gave nothing
const CS = 'zz_e2e_cs';               // Customer Service: books trips, approves requests, payments, every booking
const TRIP = 'ZZTEST E2E trip';
const SIGNUP = 'zz_e2e_signup';      // made by the sign-up test (a new person with no contract)
const RESETUSER = 'zz_e2e_reset';    // made by the password-reset test
const USERS = [CLIENT, STAFF, NOACCESS, CS, SIGNUP, RESETUSER, 'zz_e2e_admin']; // (zz_e2e_admin: from an older run, cleaned up)
const CONTRACT_RX = /^ZZTEST-E2E-/;

function guard() {
  const uri = process.env.MONGODB_URI || '';
  if (process.env.NODE_ENV === 'production') throw new Error('E2E tests never run with NODE_ENV=production.');
  if (!/^mongodb:\/\/(localhost|127\.0\.0\.1)(:\d+)?\//.test(uri)) throw new Error('E2E tests only run against a database on this computer.');
}
const model = (name) => require(path.join(BE, 'models', name));

async function connect() {
  guard();
  if (mongoose.connection.readyState !== 1) await mongoose.connect(process.env.MONGODB_URI);
}
async function disconnect() { await mongoose.disconnect(); }

/** A password that passes the site's rule, new for every run (kept only in e2e/.auth/, never committed). */
const newPassword = () => 'Zz!' + crypto.randomBytes(9).toString('base64url') + '9a';
const day = (offset) => { const d = new Date(Date.now() + offset * 86400000); return d.toLocaleDateString('en-CA'); };

async function seed() {
  await connect();
  await cleanup(); // a previous run that stopped half-way
  const User = model('User'), Contract = model('Contract'), Schedule = model('Schedule');
  const { saveAccess } = require(path.join(BE, 'lib', 'permissions'));
  const passwords = { [CLIENT]: newPassword(), [STAFF]: newPassword(), [NOACCESS]: newPassword(), [CS]: newPassword() };
  await User.create({ username: CLIENT, role: 'client', name: 'ZZ E2E Client', passwordHash: await bcrypt.hash(passwords[CLIENT], 10), fromContract: true });
  await User.create({ username: STAFF, role: 'staff', name: 'ZZ E2E Staff', passwordHash: await bcrypt.hash(passwords[STAFF], 10), fromContract: true, department: 'cs', level: 'employee', jobTitle: 'Customer Service Employee' });
  await User.create({ username: NOACCESS, role: 'staff', name: 'ZZ E2E No Access', passwordHash: await bcrypt.hash(passwords[NOACCESS], 10), fromContract: true });
  await User.create({ username: CS, role: 'staff', name: 'ZZ E2E Customer Service', passwordHash: await bcrypt.hash(passwords[CS], 10), fromContract: true });
  await saveAccess(CS, { read: true, sections: ['client', 'contract', 'payments', 'nights', 'team', 'notes', 'account'], reserve: true, approve: true, bookingAlerts: true, payment: true, bookings: true, discount: true, schedule: true, tripUpdates: true, clients: true, chat: true, inbox: true, hajj: true, reports: true }, 'e2e');
  // The staff member may open and edit every contract (and nothing else).
  await saveAccess(STAFF, { read: true, add: false, edit: 'all', sections: ['client', 'contract', 'payments', 'nights', 'team', 'notes', 'account'] }, 'e2e');
  // 18 nights, two people, linked to the test client.
  await Contract.create({
    contractNo: CONTRACT, ref: 'ZZTEST', username: CLIENT, pax: 2, nights: 18, purchaseType: 'cash', purchasePrice: 1000, deposit: 1000, depositCollected: 1000,
    contractDate: day(-30), endOfContract: day(700), client: { name: 'ZZ E2E Client', phones: ['01000000000'] }, remarks: 'before the test'
  });
  // A 9-night trip a month from now.
  const trip = await Schedule.create({ destination: { en: TRIP, ar: TRIP }, description: { en: '', ar: '' }, start: day(30), end: day(39), seats: 20, nights: 9 });
  return { passwords, tripId: String(trip._id) };
}

async function cleanup() {
  await connect();
  const User = model('User'), Contract = model('Contract'), Schedule = model('Schedule'), Reservation = model('Reservation'), Room = model('Room');
  const { removeAccess } = require(path.join(BE, 'lib', 'permissions'));
  const trips = await Schedule.find({ 'destination.en': TRIP }).select('_id').lean();
  const tripIds = trips.map((t) => t._id);
  const out = {
    reservations: (await Reservation.deleteMany({ $or: [{ contractNo: CONTRACT_RX }, { username: { $in: USERS } }] })).deletedCount,
    rooms: tripIds.length ? (await Room.deleteMany({ scheduleId: { $in: tripIds } })).deletedCount : 0,
    trips: (await Schedule.deleteMany({ 'destination.en': TRIP })).deletedCount,
    contracts: (await Contract.deleteMany({ contractNo: CONTRACT_RX })).deletedCount,
    users: (await User.deleteMany({ username: { $in: USERS } })).deletedCount,
    contractRequests: (await model('ContractRequest').deleteMany({ username: { $in: USERS } })).deletedCount,
    placeRequests: (await model('PlaceRequest').deleteMany({ requestedBy: { $in: USERS } })).deletedCount
  };
  out.sheets = await cleanSheets();
  for (const u of USERS) await removeAccess(u);
  try { out.logLines = (await model('AuditLog').deleteMany({ $or: [{ by: { $in: USERS } }, { target: { $in: USERS } }] })).deletedCount; } catch (e) { /* no log yet */ }
  return out;
}

/** Collection sheets made by the test accounts go, and the sheet counter goes back to the last real sheet. */
async function cleanSheets() {
  await connect();
  const Sheet = model('CollectionSheet');
  const gone = (await Sheet.deleteMany({ collector: { $in: USERS } })).deletedCount;
  const last = await Sheet.findOne().sort({ no: -1 }).select('no').lean();
  if (last) await model('Setting').updateOne({ key: 'collectionSheetSeq' }, { $set: { value: last.no } });
  else await model('Setting').deleteOne({ key: 'collectionSheetSeq' });
  return gone;
}

/** Start of a booking test: no bookings on the test contract, all its nights unused. */
async function resetBookings() {
  await connect();
  await model('Reservation').deleteMany({ contractNo: CONTRACT });
  await model('Room').deleteMany({ 'members.contractNo': CONTRACT });
  await model('Contract').updateOne({ contractNo: CONTRACT }, { $set: { websiteNights: 0 } });
  await model('Schedule').updateOne({ 'destination.en': TRIP }, { $set: { seats: 20 } });
}
/** A booking made the normal way (same server code as the site), for tests that need one already. */
async function makeBooking(tripId) {
  await connect();
  const { bookOnContract } = require(path.join(BE, 'lib', 'bookingCore'));
  const contract = await model('Contract').findOne({ contractNo: CONTRACT });
  const out = await bookOnContract({ user: { username: CLIENT, role: 'client', name: 'ZZ E2E Client' }, contract, scheduleId: tripId,
    travelers: [{ name: 'ZZ E2E Client', age: 'adult' }], needsApproval: true });
  if (out.status !== 201) throw new Error('Test booking not made: ' + JSON.stringify(out.body));
}

/** Give a fake employee exactly this access (the tests that check what an employee may see). */
async function setAccess(username, access) {
  if (!/^zz_e2e_/.test(username)) throw new Error('Only fake accounts');
  await connect();
  await require(path.join(BE, 'lib', 'permissions')).saveAccess(username, access, 'e2e');
}
/** A fake account with a valid password-reset link (as if the email had been sent); returns the link's token. */
async function makeResetLink() {
  await connect();
  const token = crypto.randomBytes(32).toString('hex');
  const hash = crypto.createHash('sha256').update(token).digest('hex');
  await model('User').deleteMany({ username: RESETUSER });
  await model('User').create({ username: RESETUSER, role: 'client', name: 'ZZ E2E Reset', fromContract: true, passwordHash: await bcrypt.hash(newPassword(), 10), resetTokenHash: hash, resetExpires: new Date(Date.now() + 3600e3) });
  return token;
}
async function tripSeats() { await connect(); const t = await model('Schedule').findOne({ 'destination.en': TRIP }).lean(); return t && t.seats; }

/** Read-only checks used by the tests. */
async function contractNow() { await connect(); const c = await model('Contract').findOne({ contractNo: CONTRACT }); return c && c.toObject(); } // not lean: client data is decrypted on load
async function bookingsNow() { await connect(); return model('Reservation').find({ contractNo: CONTRACT }).lean(); }

module.exports = { cleanSheets, CONTRACT, CLIENT, STAFF, NOACCESS, CS, SIGNUP, RESETUSER, TRIP, setAccess, makeResetLink, tripSeats, seed, cleanup, resetBookings, makeBooking, contractNow, bookingsNow, connect, disconnect };
