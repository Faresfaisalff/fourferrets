// Test accounts, one for every job, to try the system as each person would (fake people only).
// They all start with "test." and use a fake contract (ZZTEST-DEMO-1) and a fake trip ("ZZTEST demo trip").
//   node scripts/test-users.js          make them (or give them new passwords); prints the passwords once
//   node scripts/test-users.js remove   remove them, with the fake contract, trip and their bookings
// Only on a database on this computer, never in production.
require('dotenv').config();
const crypto = require('crypto');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Contract = require('../models/Contract');
const Schedule = require('../models/Schedule');
const Reservation = require('../models/Reservation');
const { saveAccess, removeAccess } = require('../lib/permissions');

const CONTRACT = 'ZZTEST-DEMO-1';
const TRIP = 'ZZTEST demo trip';
const ALL = ['client', 'contract', 'payments', 'nights', 'team', 'notes', 'account', 'idNumber', 'cancellation'];
// [username, name, job, department, access]
const STAFF = [
  ['test.cs', 'Test Customer Service', 'Customer Service', 'cs', { read: true, sections: ALL, reserve: true, approve: true, bookingAlerts: true, discount: true, chat: true, inbox: true, hajj: true, logins: true }],
  ['test.archive', 'Test Archive', 'Archive (final approval, every booking)', 'archive', { read: true, sections: ALL, bookings: true, schedule: true, tripUpdates: true, approveDiscount: true, reports: true }],
  ['test.accounting', 'Test Accountant', 'Accounting', 'accounting', { read: true, sections: ['client', 'contract', 'payments'], payment: true, installments: true, reports: true, summary: true }],
  ['test.collector', 'Test Collector', 'Collector', 'collector', { read: true, sections: ['client', 'contract', 'payments'], installments: true, collector: true }],
  ['test.guide', 'Test Tour Guide', 'Tour guide', undefined, { tripUpdates: true }],
  ['test.sales', 'Test Sales', 'Sales', 'sales', { read: true, add: true, edit: 'own', sections: ['client', 'contract'] }]
];
const CLIENT = ['test.client', 'Test Client'];
const OLD = ['test.reservations']; // earlier name of the Archive account: removed when the accounts are made again
const USERS = [...STAFF.map((s) => s[0]), CLIENT[0], ...OLD];

const day = (offset) => new Date(Date.now() + offset * 86400000).toLocaleDateString('en-CA');
const password = () => 'Tt!' + crypto.randomBytes(6).toString('base64url') + '7a';

async function make() {
  const out = [];
  await User.deleteMany({ username: { $in: OLD } }); for (const x of OLD) await removeAccess(x);
  for (const [username, name, job, department, access] of STAFF) {
    const pw = password();
    await User.findOneAndUpdate({ username }, { username, name, role: 'staff', jobTitle: job, department, level: 'employee', isApproved: true, passwordHash: await bcrypt.hash(pw, 10) }, { upsert: true });
    await saveAccess(username, access, 'test-users');
    out.push([job, username, pw]);
  }
  const pw = password();
  await User.findOneAndUpdate({ username: CLIENT[0] }, { username: CLIENT[0], name: CLIENT[1], role: 'client', isApproved: true, passwordHash: await bcrypt.hash(pw, 10) }, { upsert: true });
  out.push(['Client', CLIENT[0], pw]);
  if (!(await Contract.exists({ contractNo: CONTRACT }))) {
    await Contract.create({ contractNo: CONTRACT, ref: 'ZZTEST', username: CLIENT[0], pax: 2, nights: 30, purchaseType: 'cash', purchasePrice: 1000, deposit: 1000, depositCollected: 1000,
      contractDate: day(-10), endOfContract: day(700), client: { name: CLIENT[1], phones: ['01000000000'] }, remarks: 'Test contract for the test accounts' });
  }
  if (!(await Schedule.exists({ 'destination.en': TRIP }))) {
    await Schedule.create({ destination: { en: TRIP, ar: 'رحلة تجريبية ZZTEST' }, description: { en: 'Test trip: not real', ar: 'رحلة تجريبية: ليست حقيقية' }, start: day(45), end: day(54), seats: 20, nights: 9 });
  }
  console.log('\nTest accounts (passwords shown only now; run again for new ones):\n');
  out.forEach(([job, u, p]) => console.log(`  ${job.padEnd(28)} ${u.padEnd(20)} ${p}`));
  console.log(`\nThe client owns contract ${CONTRACT}; book them on "${TRIP}".\n`);
}

async function remove() {
  const trips = (await Schedule.find({ 'destination.en': TRIP }).select('_id').lean()).map((t) => t._id);
  const r = await Reservation.deleteMany({ $or: [{ contractNo: CONTRACT }, { username: { $in: USERS } }, ...(trips.length ? [{ scheduleId: { $in: trips } }] : [])] });
  await Schedule.deleteMany({ 'destination.en': TRIP });
  await Contract.deleteMany({ contractNo: CONTRACT });
  const u = await User.deleteMany({ username: { $in: USERS } });
  for (const x of USERS) await removeAccess(x);
  console.log(`Removed ${u.deletedCount} test accounts, ${r.deletedCount} test bookings, the test contract and trip.`);
}

(async () => {
  if (process.env.NODE_ENV === 'production') throw new Error('Never in production.');
  if (!/^mongodb:\/\/(localhost|127\.0\.0\.1)(:\d+)?\//.test(process.env.MONGODB_URI || '')) throw new Error('Only for a database on this computer.');
  await mongoose.connect(process.env.MONGODB_URI);
  await (process.argv[2] === 'remove' ? remove() : make());
  await mongoose.disconnect();
})().catch(async (e) => { console.error(e.message); await mongoose.disconnect(); process.exit(1); });
