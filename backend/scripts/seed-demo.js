// Made-up example data for a DEMO database: contracts, client logins, employees, Umrah trips,
// bookings, a chat and a contact message. No real people.
// Runs only on a database whose name contains "demo" (e.g. fourferrets_demo).
//   node scripts/seed-demo.js            (re-creates the examples)
//   DEMO_SEED=1 in .env                  (server fills an empty demo database at start-up)
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const Contract = require('../models/Contract');
const User = require('../models/User');
const StaffAccess = require('../models/StaffAccess');
const Schedule = require('../models/Schedule');
const Reservation = require('../models/Reservation');
const ChatMessage = require('../models/ChatMessage');
const Message = require('../models/Message');
const Trip = require('../models/Trip');
const { normalize } = require('../lib/permissions');
const { bookOnContract } = require('../lib/bookingCore');

// The demo logins' password is never in the code (anyone who can read the code would know it): it comes from
// DEMO_PASSWORD, set by hand where the demo runs. Without it the demo gets random passwords nobody knows.
const DEMO_PW = String(process.env.DEMO_PASSWORD || '');
if (DEMO_PW.length < 12) console.warn('Demo: DEMO_PASSWORD is not set (12+ characters), so the demo logins get random passwords nobody knows.');
const demoPassword = () => (DEMO_PW.length >= 12 ? DEMO_PW : require('crypto').randomBytes(24).toString('base64url'));
const addYears = (d, y) => String(Number(d.slice(0, 4)) + y) + d.slice(4);

// [no, name, spouse, job, area, office, phone, id, pax, nights, used, type, price, deposit, plan[count, amount], everyMonths, firstDue, paidCount, date, extra]
const C = [
  ['90001', 'محمد أحمد عبد الله السيد', 'هالة محمود', 'مهندس', 'مدينة نصر', 'Nasr City', '01012345671', '28503150101234', 2, 40, 9, 'installments', 36000, 12000, [24, 1000], 1, '2025-12-01', 11, '2025-11-10'],
  ['90002', 'فاطمة محمود حسن علي', '', 'طبيبة', 'مصر الجديدة', 'Heliopolis', '01122334452', '29007220104562', 1, 30, 0, 'cash', 28000, 28000, null, 0, '', 0, '2026-02-03'],
  ['90003', 'أحمد مصطفى إبراهيم خليل', 'ريهام سعيد', 'محاسب', 'سموحة', 'Alexandria', '01233445563', '28211050201239', 2, 50, 18, 'installments', 45000, 15000, [30, 1000], 1, '2025-06-01', 10, '2025-05-12'],
  ['90004', 'منى سعيد عبد الرحمن', 'خالد فؤاد', 'مدرسة', 'المهندسين', 'Mohandessin', '01098765434', '29103180103348', 2, 20, 20, 'installments', 24000, 6000, [6, 3000], 3, '2025-03-01', 6, '2025-01-20'],
  ['90005', 'خالد عمر يوسف محمد', 'نهى عادل', 'رجل أعمال', 'التجمع الخامس', 'Nasr City', '01555666775', '27809090105671', 4, 30, 0, 'installments', 30000, 10000, [8, 2500], 3, '2026-01-15', 3, '2025-12-20'],
  ['90006', 'سارة حسين كامل', '', 'صيدلانية', 'مصر الجديدة', 'Heliopolis', '01011223346', '29405120107784', 1, 30, 0, 'installments', 36000, 9000, [27, 1000], 1, '2024-05-01', 5, '2024-04-02', { cancelled: { reason: 'طلب العميل لظروف خاصة', totalPaid: 14000, fees: 3000, refunded: 11000, date: '2025-02-10' } }],
  ['90007', 'عمرو جمال سليمان', 'دينا أشرف', 'ضابط', 'سيدي جابر', 'Alexandria', '01199887767', '27512010208893', 2, 20, 9, 'cash', 22000, 22000, null, 0, '', 0, '2020-12-31', { years: 5 }],
  ['90008', 'نادية فتحي عبد العزيز', 'سامي حلمي', 'موظفة بنك', 'الدقي', 'Mohandessin', '01066554438', '28808250109945', 3, 45, 0, 'installments', 40000, 10000, [12, 2500], 1, '2026-06-01', 5, '2026-05-05'],
  ['90009', 'يوسف إبراهيم عوض', 'منة الله طارق', 'مبرمج', 'مدينة نصر', 'Nasr City', '01277788899', '29201300112237', 2, 30, 0, 'installments', 33000, 9000, [24, 1000], 1, '2025-11-01', 12, '2025-10-01', { blocked: 'مراجعة المستندات' }],
  ['90010', 'هبة علي مصطفى', 'وليد شوقي', 'مهندسة ديكور', 'مصر الجديدة', 'Heliopolis', '01011122233', '29306110105528', 2, 30, 9, 'cash', 26000, 26000, null, 0, '', 0, '2025-08-14'],
  ['90011', 'طارق محمد فوزي', 'إيمان رضا', 'تاجر', 'المنتزه', 'Alexandria', '01144455566', '27002140201116', 2, 60, 27, 'installments', 50000, 20000, [10, 3000], 6, '2024-01-01', 6, '2023-12-10', { discounts: 500 }],
  ['90012', 'رانيا عادل شريف', 'محمد يسري', 'محامية', 'التجمع الخامس', 'Nasr City', '01288899900', '29510050106653', 2, 30, 0, 'installments', 30000, 10000, [20, 1000], 1, '2026-09-01', 2, '2026-08-15']
];

const isDemoDb = () => /demo/i.test(mongoose.connection.name || '');

/** Remove the earlier examples and add them fresh (needs an open connection to a demo database). */
async function seedDemo({ log = console.log } = {}) {
  if (!isDemoDb()) throw new Error('Refusing: "' + mongoose.connection.name + '" is not a demo database (its name must contain "demo").');

  // ---- remove earlier example data ----
  const demoNos = C.map((x) => x[0]);
  await Reservation.deleteMany({ contractNo: { $in: demoNos } });
  await Contract.deleteMany({ contractNo: { $in: demoNos } });
  const demoUsers = (await User.find({ username: /\.demo$/ }).select('username').lean()).map((u) => u.username);
  await StaffAccess.deleteMany({ username: { $in: demoUsers } });
  await ChatMessage.deleteMany({ clientUsername: { $in: demoUsers } });
  await Trip.deleteMany({ username: { $in: demoUsers } });
  await User.deleteMany({ username: { $in: demoUsers } });
  await Schedule.deleteMany({ 'description.en': /\(demo\)/ });
  await Message.deleteMany({ email: /@example\.com$/ });

  // ---- contracts ----
  for (const [no, name, spouse, job, area, office, phone, id, pax, nights, used, type, price, deposit, plan, every, firstDue, paidCount, date, extra = {}] of C) {
    const years = extra.years || 5;
    const c = {
      contractNo: no, ref: String(Number(no) - 80000), contractDate: date, clientType: 'Contract', hotelsLevel: price >= 40000 ? 4 : 3,
      client: { name, spouseName: spouse || undefined, job, nationality: 'مصري', address: area + '، القاهرة', area, phones: [phone], idType: 'رقم قومي', idNumber: id },
      pax, nights, umrahCount: Math.round(nights / 10), yearsOfContract: years, endOfContract: addYears(date, years),
      purchaseType: type, purchasePrice: price, deposit, depositCollected: deposit,
      installmentPlan: plan ? [{ count: plan[0], amount: plan[1] }] : [], installmentEveryMonths: every || undefined, firstDueDate: firstDue || undefined,
      installmentsCollected: plan ? paidCount * plan[1] : 0, installmentsPaidCount: paidCount, discounts: extra.discounts || 0,
      office, csOffice: office, team: { collector: plan ? 'أ. محمود' : undefined, sales: 'أ. ياسمين' },
      nightsUsed: used, umrahStatus: used ? 'used' : '', isActive: true, delivery: { method: 'تسليم باليد', date }
    };
    if (extra.cancelled) { c.flags = { CXL: true }; c.cancellation = { ...extra.cancelled, by: 'admin', at: new Date(extra.cancelled.date) }; c.isActive = false; }
    if (extra.blocked) c.blocked = { reason: extra.blocked, by: 'admin', at: new Date() };
    if (no === '90001') c.comments = [{ text: 'العميل يفضل التواصل على واتساب بعد الساعة ٥ مساءً.', by: 'sara.demo', byName: 'سارة (خدمة العملاء)' }];
    await Contract.create(c);
  }

  // ---- client logins (linked to their contracts) ----
  const clients = [['mohamed.demo', '90001'], ['fatma.demo', '90002'], ['ahmed.demo', '90003'], ['nadia.demo', '90008']];
  const clientHash = await bcrypt.hash(demoPassword(), 10);
  for (const [username, no] of clients) {
    const row = C.find((x) => x[0] === no);
    await User.create({ username, passwordHash: clientHash, name: row[1], email: username.replace('.demo', '') + '@example.com', phone: row[6], address: row[4] + '، القاهرة', role: 'client' });
    await Contract.updateOne({ contractNo: no }, { $set: { username } });
  }
  // one client who signed up but hasn't linked a contract yet (shows as a "suggested" contract by phone)
  await User.create({ username: 'hiba.demo', passwordHash: clientHash, name: 'هبة علي مصطفى', email: 'hiba@example.com', phone: '01011122233', address: 'مصر الجديدة، القاهرة', role: 'client' });

  // ---- employees, each with their own access ----
  const staffHash = await bcrypt.hash(demoPassword(), 10);
  const SECTIONS = ['client', 'idNumber', 'contract', 'payments', 'nights', 'team', 'cancellation', 'notes', 'account'];
  const staff = [
    ['sara.demo', 'سارة إبراهيم', 'Customer Service', { read: true, sections: SECTIONS, reserve: true, approve: true, bookingAlerts: true, discount: true, chat: true, hajj: true, link: true, logins: true }],
    ['omar.demo', 'عمر حسن', 'Accountant', { read: true, sections: ['client', 'contract', 'payments'], installments: true, payment: true, reports: true, summary: true }],
    ['laila.demo', 'ليلى سمير', 'Sales', { read: true, add: true, edit: 'own', sections: ['client', 'contract'] }]
  ];
  for (const [username, name, jobTitle, access] of staff) {
    await User.create({ username, passwordHash: staffHash, name, email: username.replace('.demo', '') + '@example.com', phone: '0100000000' + staff.findIndex((s) => s[0] === username), role: 'staff', jobTitle, isApproved: true });
    await StaffAccess.create({ username, access: normalize(access), updatedBy: 'admin' });
  }

  // ---- Umrah trips ----
  const umrah = [
    { en: 'Umrah – December 2026', ar: 'عمرة ديسمبر ٢٠٢٦', start: '2026-12-05', end: '2026-12-15', mk: 5, md: 4, seats: 40, tripNo: 'U-2612' },
    { en: 'Umrah – Mid-year break', ar: 'عمرة إجازة نصف العام', start: '2027-01-24', end: '2027-02-02', mk: 5, md: 3, seats: 30, tripNo: 'U-2701' },
    { en: 'Umrah – Ramadan 1448', ar: 'عمرة رمضان ١٤٤٨', start: '2027-02-25', end: '2027-03-08', mk: 7, md: 3, seats: 45, tripNo: 'U-2802' }
  ];
  const trips = [];
  for (const u of umrah) {
    trips.push(await Schedule.create({
      destination: { en: u.en, ar: u.ar }, description: { en: 'Flights, visa and hotels near the Haram (demo)', ar: 'طيران وتأشيرة وفنادق قريبة من الحرم (demo)' },
      start: u.start, end: u.end, seats: u.seats, tripNo: u.tripNo, airline: 'EgyptAir', hotelsLevel: 4,
      makkah: { nights: u.mk, from: u.start }, madinah: { nights: u.md }
    }));
  }

  // ---- bookings ----
  const get = (no) => Contract.findOne({ contractNo: no });
  const book = async (who, no, trip, travelers, needsApproval = false) => {
    const out = await bookOnContract({ user: { username: who }, contract: await get(no), scheduleId: trip._id, travelers, needsApproval });
    if (out.status !== 201) console.warn(`Booking on ${no} not made: ${out.body.error}`);
  };
  await book('sara.demo', '90001', trips[0], [{ name: 'محمد أحمد عبد الله السيد' }, { name: 'هالة محمود' }]);
  await book('sara.demo', '90010', trips[0], [{ name: 'هبة علي مصطفى' }, { name: 'وليد شوقي' }]);
  await book('sara.demo', '90011', trips[2], [{ name: 'طارق محمد فوزي' }, { name: 'إيمان رضا' }]);
  await book('nadia.demo', '90008', trips[1], [{ name: 'نادية فتحي عبد العزيز' }, { name: 'سامي حلمي' }, { name: 'ملك سامي', age: 'child' }], true); // waits for approval

  // ---- a chat and a contact-form message ----
  await ChatMessage.create({ clientUsername: 'mohamed.demo', sender: 'client', senderName: 'محمد أحمد عبد الله السيد', text: 'السلام عليكم، هل يمكن تغيير الفندق في مكة لرحلة ديسمبر؟' });
  await ChatMessage.create({ clientUsername: 'mohamed.demo', sender: 'support', senderName: 'سارة إبراهيم', text: 'وعليكم السلام، نعم ممكن. سنرسل لك الخيارات المتاحة اليوم.' });
  await ChatMessage.create({ clientUsername: 'ahmed.demo', sender: 'client', senderName: 'أحمد مصطفى إبراهيم خليل', text: 'عايز أعرف المبلغ المتأخر عليّ كام؟' });
  await Message.create({ name: 'Karim Adel', email: 'karim@example.com', phone: '01000001111', message: 'I would like details about Umrah packages for a family of 4 in Ramadan.' });

  log(`Demo data ready: ${C.length} contracts, ${clients.length + 1} client logins, ${staff.length} employees, ${umrah.length} Umrah trips, bookings, chats.`);
}

/** At start-up (DEMO_SEED=1): fill the demo database once, if it has no example contracts yet. */
async function seedIfEmpty() {
  if (!isDemoDb()) { console.warn('DEMO_SEED is on but "' + mongoose.connection.name + '" is not a demo database: no examples added.'); return; }
  if (await Contract.exists({ contractNo: '90001' })) return;
  await seedDemo();
}

module.exports = { seedDemo, seedIfEmpty };

if (require.main === module) {
  require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
  mongoose.connect(process.env.MONGODB_URI)
    .then(() => seedDemo())
    .then(() => mongoose.disconnect())
    .catch((e) => { console.error('Seed failed:', e.message); process.exit(1); });
}
