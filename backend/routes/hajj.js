// Hajj: the lottery and direct Hajj.
//  - Public: the current season (lottery dates, packages, places left). No personal data.
//  - Clients (logged in): enter the lottery or book direct Hajj for themselves and family,
//    see their applications and payments, cancel before paying.
//  - Staff with the "hajj" power (Customer Service by default; Admin always): register people,
//    mark lottery winners / not won, cancel. The Admin sets up seasons and can run a draw.
//  - Staff with the "payment" power (Accounting) can see applications and record payments.
// National ID numbers are private: clients see their own; staff see them only with the
// "ID number" section, otherwise just the last 4 digits.

const express = require('express');
const { requirePower } = require('../lib/permissions');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const multer = require('multer');
const mongoose = require('mongoose');
const HajjSeason = require('../models/HajjSeason');
const HajjApplication = require('../models/HajjApplication');
const Contract = require('../models/Contract');
const { requireAuth, requireRole } = require('../middleware/auth');
const { contractPermsFor } = require('../lib/permissions');
const { normalizePhone } = require('../lib/contractCalc');
const { receiptUsedBy } = require('../lib/receipts');

const router = express.Router();
const { wrap } = require('../lib/http');
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const today = () => new Date().toLocaleDateString('en-CA');
const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const isId = (v) => mongoose.isValidObjectId(v);
const MAX_PERSONS = 10;
const MAX_CLIENT_APPS = 3; // open applications per client account and season
const MAX_CLIENT_TOTAL = 6; // all applications per client account and season, cancelled ones too (cancel-and-apply-again)
const MAX_PER_NET = 20; // client applications per network a day (accounts are free to make, networks are not)
const MAX_PER_WIDE_NET = 100; // ...and per IPv6 /48 (see the apply route)
const RELATIONS = ['self', 'spouse', 'parent', 'child', 'sibling', 'mahram', 'other'];
const { validPayMethod } = require('../lib/dropdowns');
const dueOf = HajjApplication.dueOf;

/* ---------------- helpers ---------------- */

const text = (v, max = 200) => (typeof v === 'string' || typeof v === 'number' ? String(v) : '').trim().slice(0, max);
const loc2 = (v, max) => (v && typeof v === 'object' ? { en: text(v.en, max), ar: text(v.ar, max) } : { en: text(v, max), ar: text(v, max) });

function lotteryOpen(s, day = today()) {
  const l = s.lottery || {};
  if (!l.enabled) return false;
  if (l.opensAt && day < l.opensAt) return false;
  if (l.closesAt && day > l.closesAt) return false;
  return true;
}

/**
 * Egyptian national ID (14 digits): century digit (2 = 1900s, 3 = 2000s), YYMMDD, governorate,
 * serial, and the 13th digit is odd for men. Returns { birthDate, gender } or null if invalid.
 */
function readNationalId(id) {
  if (!/^[23]\d{13}$/.test(id)) return null;
  const year = (id[0] === '2' ? 1900 : 2000) + Number(id.slice(1, 3));
  const month = Number(id.slice(3, 5)), day = Number(id.slice(5, 7));
  const d = new Date(Date.UTC(year, month - 1, day));
  if (d.getUTCFullYear() !== year || d.getUTCMonth() !== month - 1 || d.getUTCDate() !== day) return null;
  if (d > new Date()) return null;
  return { birthDate: d.toISOString().slice(0, 10), gender: Number(id[12]) % 2 ? 'male' : 'female' };
}

/** Clean the people on an application. Returns { applicants } or { error, index, field }. */
function cleanApplicants(raw) {
  if (!Array.isArray(raw) || !raw.length) return { error: 'Add at least one person.' };
  if (raw.length > MAX_PERSONS) return { error: `Up to ${MAX_PERSONS} people per application.` };
  const out = [];
  for (let i = 0; i < raw.length; i++) {
    const x = raw[i] || {};
    const a = {
      name: text(x.name, 120),
      idType: x.idType === 'passport' ? 'passport' : 'national',
      idNumber: text(x.idNumber, 30).replace(/\s+/g, ''),
      phone: x.phone ? normalizePhone(x.phone) : '',
      relation: RELATIONS.includes(x.relation) ? x.relation : (i === 0 ? 'self' : 'other')
    };
    const fail = (field, error) => ({ error: `Person ${i + 1}: ${error}`, index: i, field });
    if (!a.name || a.name.split(/\s+/).length < 3) return fail('name', 'write the full name (at least three names, as on the ID).');
    if (a.idType === 'national') {
      const info = readNationalId(a.idNumber);
      if (!info) return fail('idNumber', 'the national ID number should be 14 digits.');
      a.birthDate = info.birthDate; a.gender = info.gender;
    } else {
      if (!/^[A-Za-z0-9]{5,20}$/.test(a.idNumber)) return fail('idNumber', 'enter the passport number.');
      if (!DATE.test(x.birthDate || '') || x.birthDate > today()) return fail('birthDate', 'enter the date of birth.');
      if (!['male', 'female'].includes(x.gender)) return fail('gender', 'choose male or female.');
      a.birthDate = x.birthDate; a.gender = x.gender;
    }
    if (a.phone && !/^01\d{9}$/.test(a.phone)) return fail('phone', 'the mobile number should be 11 digits starting with 01.');
    if (i === 0 && !a.phone) return fail('phone', 'enter a mobile number to reach you.');
    if (out.some((o) => o.idNumber === a.idNumber)) return fail('idNumber', 'this ID number is already on this application.');
    out.push(a);
  }
  return { applicants: out };
}

// "••••••••••1234"
// Whole years from a "YYYY-MM-DD" birth date to today.
function yearsOld(birthDate) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(birthDate || '');
  if (!m) return null;
  const now = new Date();
  return now.getFullYear() - +m[1] - ((now.getMonth() + 1) * 100 + now.getDate() < +m[2] * 100 + +m[3] ? 1 : 0);
}
const mask = (id) => (id ? '•'.repeat(Math.max(0, id.length - 4)) + id.slice(-4) : '');

// The uploaded papers without the stored file names.
const docList = (a, staff = true) => (a.documents || []).map((d) => ({ _id: d._id, person: d.person, kind: d.kind, mime: d.mime, size: d.size, uploadedAt: d.uploadedAt, ...(staff ? { uploadedBy: d.uploadedBy } : {}) }));
// Papers each person still needs: both sides of the national ID (or the passport) and a photo.
function missingDocs(o) {
  const have = (i, k) => (o.documents || []).some((d) => d.person === i && d.kind === k);
  let missing = 0;
  (o.applicants || []).forEach((p, i) => {
    const need = p.idType === 'passport' ? ['passport', 'photo'] : ['idFront', 'idBack', 'photo'];
    missing += need.filter((k) => !have(i, k)).length;
  });
  return missing;
}

/** An application as sent to the browser. Hides ID numbers and phones unless allowed. */
// staff views hide phones unless the caller passes showPhonesFor(req); a client sees their own
function view(a, { showIds = true, staff = true, showPhones = !staff } = {}) {
  const o = a.toObject ? a.toObject() : { ...a };
  const due = r2(dueOf(o));
  const out = {
    ...o,
    documents: docList(o, staff),
    docsMissing: missingDocs(o),
    // Without the ID right, the birth date (part of a national ID) is sent as an age only.
    applicants: (o.applicants || []).map(({ birthDate, ...p }) => ({ ...p, idNumber: showIds ? p.idNumber : mask(p.idNumber), phone: showPhones ? p.phone : '',
      ...(showIds ? { birthDate } : { ageYears: yearsOld(birthDate) }) })),
    due, paid: r2(o.paid), remaining: r2(Math.max(0, due - (o.paid || 0)))
  };
  // ID fingerprints are only for lookups inside the server.
  out.applicants = out.applicants.map(({ idFp, ...p }) => p);
  // "this ID number is also on another application": only for those who may see ID numbers (anyone else could type
  // guesses into a new application and read the flag to work a full ID number out)
  if (staff && !showIds) delete out.idCheck;
  if (!staff) {
    delete out.idCheck; // a client is never told an ID number is also on someone else's application
    delete out.createdBy; delete out.decidedBy; delete out.cancelledBy;
    // Notes typed by staff are internal; a client sees only the notes they wrote themselves.
    if (o.source !== 'client') delete out.notes;
    out.payments = (o.payments || []).map((p) => ({ amount: p.amount, date: p.date, method: p.method, receiptNo: p.receiptNo }));
  }
  return out;
}

// The next application number comes from one counter (Setting 'hajjAppNo'), so making an application never reads
// every application there is. The first time, the counter starts from the highest number already used.
async function nextAppNo() {
  const Setting = require('../models/Setting');
  const KEY = 'hajjAppNo';
  if (!(await Setting.exists({ key: KEY }))) {
    const all = await HajjApplication.find({ appNo: /^HJ-\d+$/ }).select('appNo').lean();
    const max = all.reduce((m, x) => Math.max(m, Number(x.appNo.slice(3)) || 0), 0);
    await Setting.updateOne({ key: KEY }, { $max: { value: max } }, { upsert: true }).catch((e) => { if (e.code !== 11000) throw e; });
  }
  const s = await Setting.findOneAndUpdate({ key: KEY }, { $inc: { value: 1 } }, { new: true }).lean();
  return 'HJ-' + String(s.value).padStart(5, '0');
}

/** Take places in a package atomically. Returns true if there were enough. */
async function takeSeats(seasonId, packageId, n) {
  if (!n) return true;
  const r = await HajjSeason.updateOne(
    { _id: seasonId, packages: { $elemMatch: { _id: packageId, seatsLeft: { $gte: n } } } },
    { $inc: { 'packages.$.seatsLeft': -n } }
  );
  return r.modifiedCount === 1;
}
const giveSeats = (seasonId, packageId, n) => (n
  ? HajjSeason.updateOne({ _id: seasonId, 'packages._id': packageId }, { $inc: { 'packages.$.seatsLeft': n } })
  : null);

/**
 * Create an application (client or staff). Checks the season, the package, the dates,
 * duplicates in the same season, and takes places for a direct booking.
 */
async function createApplication({ body, user, source, allowClosed, perms = {}, net }) {
  const b = body || {};
  if (!isId(b.seasonId)) return { status: 400, body: { error: 'Choose a Hajj season.' } };
  const season = await HajjSeason.findById(b.seasonId).lean();
  if (!season || (!season.active && source === 'client')) return { status: 404, body: { error: 'This Hajj season is not open.' } };
  const type = b.type === 'direct' ? 'direct' : b.type === 'lottery' ? 'lottery' : '';
  if (!type) return { status: 400, body: { error: 'Choose the lottery or direct Hajj.' } };
  if (type === 'lottery' && !(season.lottery && season.lottery.enabled)) return { status: 400, body: { error: 'There is no lottery this season.' } };
  if (type === 'lottery' && !lotteryOpen(season) && !allowClosed) return { status: 400, body: { error: 'The lottery registration is closed.' } };
  if (type === 'direct' && !(season.direct && season.direct.enabled)) return { status: 400, body: { error: 'Direct Hajj is not available this season.' } };
  const pkg = (season.packages || []).find((p) => String(p._id) === String(b.packageId) && p.active && (type === 'lottery' ? p.forLottery : p.forDirect));
  if (!pkg) return { status: 400, body: { error: 'Choose a Hajj package.', field: 'packageId' } };
  const cleaned = cleanApplicants(b.applicants);
  if (cleaned.error) return { status: 400, body: { error: cleaned.error, index: cleaned.index, field: cleaned.field } };
  const applicants = cleaned.applicants;
  if (source === 'client' && season.terms && (season.terms.en || season.terms.ar) && !b.agree) {
    return { status: 400, body: { error: 'Please read and accept the conditions.', field: 'agree' } };
  }
  // One client account: at most 3 open applications a season (a family goes on one application), and 6 in all
  // counting cancelled ones, so nobody can fill the season (or the disk) with other people's ID numbers.
  // The client route runs these one at a time per account (oneAtATimeFor), so sends at the same moment can't all pass.
  if (source === 'client') {
    const mine = { seasonId: season._id, username: user.username };
    const tooMany = `You already have ${MAX_CLIENT_APPS} applications this season. Add family members to one of them, or contact us.`;
    if (await HajjApplication.countDocuments({ ...mine, status: { $nin: ['cancelled', 'lost'] } }) >= MAX_CLIENT_APPS) return { status: 400, body: { error: tooMany } };
    if (await HajjApplication.countDocuments(mine) >= MAX_CLIENT_TOTAL) return { status: 400, body: { error: 'You made many applications this season. Please contact us to add another.' } };
    if (net && await require('../models/AuditLog').countDocuments({ action: 'hajj.apply', net, at: { $gte: new Date(Date.now() - 864e5) } }) >= MAX_PER_NET) {
      return { status: 429, body: { error: 'Many applications were made from this network today. Please try again tomorrow or contact us.' } };
    }
  }
  // The same person can only be on one application per season (matched by the number or its fingerprint).
  const ids = applicants.map((a) => a.idNumber);
  const fpOf = (x) => HajjApplication.fingerprintOf(x, 'digits');
  const idFps = ids.map(fpOf).filter(Boolean);
  const dups = await HajjApplication.find({ seasonId: season._id, status: { $ne: 'cancelled' }, $or: [{ 'applicants.idNumber': { $in: ids } }, ...(idFps.length ? [{ 'applicants.idFp': { $in: idFps } }] : [])] })
    .select('appNo username applicants.idNumber applicants.idFp').limit(20).lean();
  const whichOf = (d) => Math.max(0, ids.findIndex((x) => d.applicants.some((p) => p.idNumber === x || (p.idFp && p.idFp === fpOf(x)))));
  const ownDup = dups.find((d) => source === 'client' && d.username === user.username);
  if (ownDup) {
    const i = whichOf(ownDup);
    return { status: 409, body: { error: `ID number …${ids[i].slice(-4)} is already on your application ${ownDup.appNo} this season.`, index: i, field: 'idNumber' } };
  }
  // On another account's application: a client is never told (that would let anyone look people up). It is
  // registered and marked for staff to check (idCheck), so it stays out of the draw until staff sort it out. Only
  // the newcomer is marked: nobody can take someone's earlier entry out of the draw by typing their number.
  // Staff who may not see ID numbers are treated the same way: an answer naming the match would let them look
  // numbers up (registered and marked instead).
  const seesIds = source === 'staff' && (perms.admin || (perms.sections || []).includes('idNumber'));
  if (dups.length && seesIds) {
    const i = whichOf(dups[0]);
    return { status: 409, body: { error: `ID number …${ids[i].slice(-4)} is already on application ${dups[0].appNo} this season.`, index: i, field: 'idNumber' } };
  }
  let contractNo, contractUser;
  if (source === 'staff' && b.contractNo) {
    // only for staff who may find contracts: otherwise "not found" or not would tell them which numbers exist
    if (!perms.admin && !perms.read) return { status: 403, body: { error: 'Putting a contract number on an application needs access to contracts. Leave it empty, or ask a supervisor.', field: 'contractNo' } };
    const c = await Contract.findOne({ contractNo: text(b.contractNo, 40) }).select('contractNo username').lean();
    if (!c) return { status: 400, body: { error: 'Contract not found.', field: 'contractNo' } };
    contractNo = c.contractNo; contractUser = c.username;
  }
  // The client account staff put the application on: that client will see everyone's full ID numbers,
  // so it must be a real client account and (unless the employee may link accounts) the contract's own.
  let username;
  if (source === 'client') username = user.username;
  else if (text(b.username, 60)) {
    username = text(b.username, 60).toLowerCase();
    if (!(await require('../models/User').exists({ username, role: 'client' }))) {
      return { status: 400, body: { error: 'No client account with this username.', field: 'username' } };
    }
    if (!perms.admin && !perms.link && username !== contractUser) {
      return { status: 403, body: { error: "You can only use the client account linked to this application's contract.", field: 'username' } };
    }
  }
  const persons = applicants.length;
  // A client's own direct booking waits for staff to confirm it (places are taken then), so nobody can
  // use up the places with unpaid bookings. Staff bookings take the places at once.
  const holds = type === 'direct' && source === 'staff';
  if (holds && !(await takeSeats(season._id, pkg._id, persons))) {
    return { status: 400, body: { error: `Not enough places left in "${pkg.name.en || pkg.name.ar}" (${pkg.seatsLeft} left).`, field: 'packageId' } };
  }
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const app = await HajjApplication.create({
        appNo: await nextAppNo(),
        seasonId: season._id, seasonYear: season.year, type,
        status: holds ? 'booked' : 'registered',
        packageId: pkg._id, packageName: { en: pkg.name.en, ar: pkg.name.ar }, price: pkg.price || 0,
        fee: type === 'lottery' ? (season.lottery.fee || 0) : 0,
        persons, seatsHeld: holds ? persons : 0,
        applicants, performedBefore: !!b.performedBefore, notes: text(b.notes, 500) || undefined,
        username,
        contractNo, source, createdBy: user.username,
        ...(dups.length ? { idCheck: true } : {})
      });
      return { status: 201, body: app };
    } catch (e) {
      if (e.code !== 11000) { if (holds) await giveSeats(season._id, pkg._id, persons); throw e; }
    }
  }
  if (holds) await giveSeats(season._id, pkg._id, persons);
  return { status: 409, body: { error: 'Please try again.' } };
}

/* ---------------- public ---------------- */

// GET /api/hajj/public → seasons shown on the website, with packages and places left.
router.get('/public', wrap(async (req, res) => {
  const seasons = await HajjSeason.find({ active: true }).sort({ createdAt: -1 }).lean();
  res.json(seasons.map((s) => ({
    _id: s._id, title: s.title, year: s.year, terms: s.terms,
    lottery: { ...(s.lottery || {}), open: lotteryOpen(s) },
    direct: s.direct,
    packages: (s.packages || []).filter((p) => p.active).map((p) => ({
      _id: p._id, name: p.name, level: p.level, description: p.description, price: p.price,
      seatsLeft: Math.max(0, p.seatsLeft || 0), forLottery: p.forLottery, forDirect: p.forDirect
    }))
  })));
}));

/* ---------------- clients ---------------- */

router.get('/mine', requireAuth, requireRole('client'), wrap(async (req, res) => {
  // Their own, plus any that staff registered on a contract linked to their account.
  const myContracts = await Contract.find({ username: req.user.username }).distinct('contractNo');
  // on a contract, only the account the contract is linked to NOW counts (not one it was unlinked from)
  const list = await HajjApplication.find({ $or: [{ username: req.user.username, contractNo: { $in: [null, ''] } }, ...(myContracts.length ? [{ contractNo: { $in: myContracts } }] : [])] }).sort({ createdAt: -1 }).lean();
  res.json(list.map((a) => view(a, { staff: false })));
}));

// One client's applications are made one after another, and one network's too (the caps count, then create).
const { oneAtATimeFor } = require('../lib/http');
const { netOf, wideNet } = require('../lib/security');

router.post('/apply', requireAuth, requireRole('client'), wrap(async (req, res) => {
  const net = netOf(req.ip);
  // and one IPv6 /48 at most 100 a day (one person can have 65,536 /64s; a phone company may give many customers
  // /64s of one /48): taken before, given back when no application was made
  const counters = require('../lib/counters'), wide = 'hw:' + wideNet(net), DAY = 864e5;
  if (wideNet(net) !== net && (await counters.add(wide, 1, DAY, MAX_PER_WIDE_NET)) > MAX_PER_WIDE_NET) {
    await counters.add(wide, -1, DAY);
    return res.status(429).json({ error: 'Many applications were made from this network today. Please try again tomorrow or contact us.' });
  }
  const out = await oneAtATimeFor('hajj-user:' + req.user.username, () => oneAtATimeFor('hajj-net:' + net, async () => {
    const o = await createApplication({ body: req.body, user: req.user, source: 'client', net });
    if (o.status !== 201 && wideNet(net) !== net) await counters.add(wide, -1, DAY);
    // on the security log before the next application is counted (the per-network limit reads it); never the ID numbers
    if (o.status === 201) {
      await require('../models/AuditLog').create({ action: 'hajj.apply', by: req.user.username, target: o.body.appNo, ip: String(req.ip || '').slice(0, 60), net,
        detail: `${o.body.persons} person(s), ${o.body.type}${o.body.idCheck ? ', ID number also on another application: check' : ''}` });
    }
    return o;
  }));
  res.status(out.status).json(out.status === 201 ? view(out.body, { staff: false }) : out.body);
}));

// A client may cancel their own application while nothing has been paid and it isn't decided yet.
router.patch('/mine/:id/cancel', requireAuth, requireRole('client'), wrap(async (req, res) => {
  if (!isId(req.params.id)) return res.status(404).json({ error: 'Application not found.' });
  const a = await HajjApplication.findById(req.params.id);
  const mine = a && (a.contractNo ? await Contract.exists({ contractNo: a.contractNo, username: req.user.username }) : a.username === req.user.username);
  if (!mine) return res.status(404).json({ error: 'Application not found.' });
  if (!['registered', 'booked'].includes(a.status)) return res.status(400).json({ error: 'This application can no longer be cancelled online. Please contact us.' });
  if ((a.paid || 0) > 0) return res.status(400).json({ error: 'Payments were made on this application. Please contact us to cancel.' });
  if (!await cancelApp(a, req.user.username, 'Cancelled by the client.')) return res.status(409).json({ error: 'This application changed just now. Please reload.' });
  res.json(view(await HajjApplication.findById(a._id), { staff: false }));
}));

// Phone notification to the client about their Hajj application (never holds up the answer).
function hajjNotify(a, kind, extra = {}) {
  if (!a || !(a.username || a.contractNo)) return;
  HajjSeason.findById(a.seasonId).select('name').lean()
    .then((s) => require('../lib/push').notifyClient({ username: a.username, contractNo: a.contractNo }, kind, { id: a._id, season: s && s.name, ...extra }))
    .catch(() => {});
}

/**
 * Change an application's status in one step, only if it is still in one of `from` (and `extra` matches).
 * Two clicks at once: only the first one changes it. Returns the application as it was just before, or null.
 */
function moveApp(a, from, $set, extra = {}) {
  return HajjApplication.findOneAndUpdate({ _id: a._id, status: { $in: from }, ...extra }, { $set }, { new: false }).lean();
}
const NOT_PAID = { $or: [{ paid: { $exists: false } }, { paid: { $lte: 0 } }] };

/** Cancel (nothing may be paid). Gives its places back once. Returns false if it changed meanwhile. */
async function cancelApp(a, by, reason) {
  const before = await moveApp(a, ['registered', 'booked', 'won', 'lost'],
    { status: 'cancelled', seatsHeld: 0, cancelledBy: by, cancelledAt: new Date(), ...(reason ? { cancelReason: reason } : {}) }, NOT_PAID);
  if (!before) return false;
  if (before.seatsHeld) await giveSeats(before.seasonId, before.packageId, before.seatsHeld);
  await recheckIds(before);
  return true;
}

/** After `gone` was cancelled: the applications it shared ID numbers with lose their check mark if no other
 *  open application this season still shares one. */
async function recheckIds(gone) {
  // each person by every form of their number: the fingerprint, the number, and the number's fingerprint
  const keysOf = (list) => [...new Set((list || []).flatMap((p) => [p.idFp, p.idNumber, HajjApplication.fingerprintOf(p.idNumber, 'digits')]).filter(Boolean))];
  const keys = keysOf(gone.applicants);
  if (!keys.length) return;
  const open = await HajjApplication.find({ seasonId: gone.seasonId, status: { $ne: 'cancelled' }, idCheck: true,
    $or: [{ 'applicants.idFp': { $in: keys } }, { 'applicants.idNumber': { $in: keys } }] }).select('_id seasonId applicants.idFp applicants.idNumber').lean();
  for (const a of open) {
    // an older application without fingerprints keeps its mark for staff (its numbers can't be compared safely)
    if (a.applicants.some((p) => !p.idFp)) continue;
    const mine = keysOf(a.applicants);
    const still = await HajjApplication.exists({ _id: { $ne: a._id }, seasonId: a.seasonId, status: { $ne: 'cancelled' },
      $or: [{ 'applicants.idFp': { $in: mine } }, { 'applicants.idNumber': { $in: mine } }] });
    if (!still) await HajjApplication.updateOne({ _id: a._id }, { $unset: { idCheck: 1 } });
  }
}

/* ---------------- staff ---------------- */

const staffOnly = wrap(async (req, res, next) => {
  req.perms = await contractPermsFor(req.user);
  if (req.perms.admin || req.perms.hajj || req.perms.payment) return next();
  res.status(403).json({ error: 'Your department cannot see Hajj applications.' });
});
const needHajj = (req, res, next) => (req.perms.admin || req.perms.hajj ? next() : res.status(403).json({ error: 'Your department cannot change Hajj applications.' }));
const showIdsFor = (req) => req.perms.admin || req.perms.sections.includes('idNumber');
// phones are client details: shown (and searchable) for those given the client section
const showPhonesFor = (req) => req.perms.admin || req.perms.sections.includes('client');

// GET /api/hajj/seasons → every season with counts (staff)
router.get('/seasons', requireAuth, staffOnly, wrap(async (req, res) => {
  const seasons = await HajjSeason.find().sort({ createdAt: -1 }).lean();
  const counts = await HajjApplication.aggregate([{ $group: { _id: { s: '$seasonId', st: '$status' }, n: { $sum: 1 }, persons: { $sum: '$persons' } } }]);
  res.json(seasons.map((s) => ({
    ...s, lotteryOpen: lotteryOpen(s),
    counts: counts.filter((c) => String(c._id.s) === String(s._id)).reduce((o, c) => { o[c._id.st] = { apps: c.n, persons: c.persons }; return o; }, {})
  })));
}));

/** Season fields from the Admin's form. */
function seasonFields(b, old) {
  b = b || {};
  const year = text(b.year, 40);
  if (!year) return { error: 'Enter the Hajj year, e.g. 1448 / 2027.' };
  // the Hijri year sets when the papers are deleted (30 days after Hajj of that year, lib/paperRetention.js)
  if (!require('../lib/paperRetention').hijriYearOf(year)) return { error: 'Write the Hijri year once, e.g. 1448 / 2027. Passports and photos are deleted 30 days after Hajj of that year.' };
  const date = (v) => (DATE.test(v || '') ? v : undefined);
  const lottery = {
    enabled: !!(b.lottery && b.lottery.enabled),
    opensAt: date(b.lottery && b.lottery.opensAt), closesAt: date(b.lottery && b.lottery.closesAt), drawDate: date(b.lottery && b.lottery.drawDate),
    places: Math.max(0, parseInt(b.lottery && b.lottery.places, 10) || 0), fee: Math.max(0, r2(b.lottery && b.lottery.fee))
  };
  if (lottery.opensAt && lottery.closesAt && lottery.closesAt < lottery.opensAt) return { error: 'The lottery closes before it opens.' };
  const oldPkgs = new Map(((old && old.packages) || []).map((p) => [String(p._id), p]));
  const packages = [];
  for (const p of (Array.isArray(b.packages) ? b.packages : []).slice(0, 30)) {
    const name = loc2(p.name, 80);
    if (!name.en && !name.ar) return { error: 'Give every package a name.' };
    const seats = Math.max(0, parseInt(p.seats, 10) || 0);
    const prev = p._id && oldPkgs.get(String(p._id));
    // Places already taken stay taken when the number of places changes.
    const taken = prev ? (prev.seats || 0) - (prev.seatsLeft || 0) : 0;
    if (seats < taken) return { error: `"${name.en || name.ar}" already has ${taken} places taken; it can't have fewer places.` };
    packages.push({
      ...(prev ? { _id: prev._id } : {}), name, level: text(p.level, 60), description: loc2(p.description, 500),
      price: Math.max(0, r2(p.price)), seats, seatsLeft: seats - taken,
      forLottery: p.forLottery !== false, forDirect: p.forDirect !== false, active: p.active !== false
    });
  }
  // A package with applications can't be removed (turn it off instead).
  const kept = new Set(packages.filter((p) => p._id).map((p) => String(p._id)));
  const removed = [...oldPkgs.keys()].filter((id) => !kept.has(id));
  return {
    fields: { title: loc2(b.title, 120), year, active: b.active !== false, terms: loc2(b.terms, 3000), lottery, direct: { enabled: !!(b.direct && b.direct.enabled) }, packages },
    removed
  };
}

router.post('/seasons', requireAuth, requirePower('hajjSeasons'), wrap(async (req, res) => {
  const { fields, error } = seasonFields(req.body);
  if (error) return res.status(400).json({ error });
  res.status(201).json(await HajjSeason.create({ ...fields, createdBy: req.user.username }));
}));

router.put('/seasons/:id', requireAuth, requirePower('hajjSeasons'), wrap(async (req, res) => {
  if (!isId(req.params.id)) return res.status(404).json({ error: 'Season not found.' });
  const old = await HajjSeason.findById(req.params.id).lean();
  if (!old) return res.status(404).json({ error: 'Season not found.' });
  const { fields, error, removed } = seasonFields(req.body, old);
  if (error) return res.status(400).json({ error });
  if (removed.length && await HajjApplication.exists({ seasonId: old._id, packageId: { $in: removed } })) {
    return res.status(400).json({ error: 'A package with applications can\'t be removed. Turn it off instead.' });
  }
  // The year sets when the papers are deleted: a change that would delete this season's papers at once is refused
  // (a typing mistake would be irreversible), and every year change is on the security log.
  const pr = require('../lib/paperRetention');
  const yearChanged = pr.hijriYearOf(old.year) !== pr.hijriYearOf(fields.year);
  if (yearChanged && !pr.seasonPapersDue(old.year) && pr.seasonPapersDue(fields.year) && await HajjApplication.exists({ seasonId: old._id, 'documents.0': { $exists: true } })) {
    return res.status(400).json({ error: 'Hajj of that year ended more than 30 days ago: saving it would delete this season\'s passports and photos at once. Check the year.' });
  }
  // Saved only if no place was taken or given back since the form's numbers were worked out (a booking at the
  // same moment would otherwise be lost from the count).
  const unchanged = (old.packages || []).map((p) => ({ packages: { $elemMatch: { _id: p._id, seatsLeft: p.seatsLeft } } }));
  const saved = await HajjSeason.findOneAndUpdate({ _id: old._id, ...(unchanged.length ? { $and: unchanged } : {}) }, { $set: { ...fields, updatedBy: req.user.username } }, { new: true });
  if (!saved) return res.status(409).json({ error: 'Places in this season changed just now. Please reload and save again.' });
  if (old.year !== fields.year) require('../lib/audit').audit(req, 'hajj.seasonYear', { target: String(old._id), detail: `${old.year} -> ${fields.year}` });
  res.json(saved);
}));

router.delete('/seasons/:id', requireAuth, requirePower('hajjSeasons'), wrap(async (req, res) => {
  if (!isId(req.params.id)) return res.status(404).json({ error: 'Season not found.' });
  if (await HajjApplication.exists({ seasonId: req.params.id })) return res.status(400).json({ error: 'This season has applications. Hide it from the website instead.' });
  await HajjSeason.deleteOne({ _id: req.params.id });
  res.json({ ok: true });
}));

// GET /api/hajj/applications?season=&type=&status=&package=&q=
router.get('/applications', requireAuth, staffOnly, wrap(async (req, res) => {
  const filter = {};
  if (isId(req.query.season)) filter.seasonId = req.query.season;
  if (['lottery', 'direct'].includes(req.query.type)) filter.type = req.query.type;
  if (['registered', 'won', 'lost', 'booked', 'cancelled'].includes(req.query.status)) filter.status = req.query.status;
  if (isId(req.query.package)) filter.packageId = req.query.package;
  const q = text(req.query.q, 60).toLowerCase();
  // Without a search, the totals come from a light read (no names or ID numbers to decrypt) and only the
  // 1000 rows shown are read in full. A search reads them all (names are encrypted, so it can't be done in the database).
  let list = await HajjApplication.find(filter).sort({ createdAt: -1 }).limit(q ? 0 : 1000).lean();
  const all = q ? null : await HajjApplication.find(filter).select('status type price fee persons paid').lean();
  if (q) {
    const digits = q.replace(/\D/g, '');
    const canIds = showIdsFor(req), canPhones = showPhonesFor(req);
    list = list.filter((a) => [a.appNo, a.contractNo, a.username, ...a.applicants.map((p) => p.name)].some((v) => v && String(v).toLowerCase().includes(q))
      // phones and ID numbers are searched only by people who may see them
      || (digits.length >= 4 && a.applicants.some((p) => (canPhones && (p.phone || '').includes(digits)) || (canIds && (p.idNumber || '').endsWith(digits)))));
  }
  const showIds = showIdsFor(req);
  const rows = list.map((a) => view(a, { showIds, showPhones: showPhonesFor(req) }));
  const live = (all ? all.map((a) => { const due = r2(dueOf(a)); return { ...a, due, paid: r2(a.paid), remaining: r2(Math.max(0, due - (a.paid || 0))) }; }) : rows)
    .filter((a) => a.status !== 'cancelled');
  const sum = (arr, k) => r2(arr.reduce((s, a) => s + (a[k] || 0), 0));
  res.json({
    count: all ? all.length : rows.length,
    totals: {
      applications: live.length, persons: live.reduce((s, a) => s + a.persons, 0),
      registered: live.filter((a) => a.status === 'registered').reduce((s, a) => s + a.persons, 0),
      won: live.filter((a) => a.status === 'won').reduce((s, a) => s + a.persons, 0),
      lost: live.filter((a) => a.status === 'lost').reduce((s, a) => s + a.persons, 0),
      booked: live.filter((a) => a.status === 'booked').reduce((s, a) => s + a.persons, 0),
      due: sum(live, 'due'), paid: sum(live, 'paid'), remaining: sum(live, 'remaining')
    },
    rows: rows.slice(0, 1000),
    canEdit: !!(req.perms.admin || req.perms.hajj),
    canPay: !!(req.perms.admin || req.perms.payment || req.perms.hajj),
    showIds
  });
}));

// POST /api/hajj/applications - staff register someone (same body as /apply, plus contractNo / username).
router.post('/applications', requireAuth, staffOnly, needHajj, wrap(async (req, res) => {
  const out = await createApplication({ body: req.body, user: req.user, source: 'staff', allowClosed: req.perms.admin, perms: req.perms });
  if (out.status === 201) hajjNotify(out.body, 'hajjRegistered');
  res.status(out.status).json(out.status === 201 ? view(out.body, { showIds: showIdsFor(req), showPhones: showPhonesFor(req) }) : out.body);
}));

// PATCH /api/hajj/applications/:id { action: 'won'|'lost'|'reopen'|'cancel', reason }
router.patch('/applications/:id', requireAuth, staffOnly, needHajj, wrap(async (req, res) => {
  if (!isId(req.params.id)) return res.status(404).json({ error: 'Application not found.' });
  const a = await HajjApplication.findById(req.params.id);
  if (!a) return res.status(404).json({ error: 'Application not found.' });
  const action = (req.body || {}).action;
  const reason = text((req.body || {}).reason, 300);
  // Every change below happens only if the application is still as it was read here
  // (status and places held), so two clicks at once can't move places twice.
  const changed = () => res.status(409).json({ error: 'This application changed just now. Please reload.' });
  const same = { seatsHeld: a.seatsHeld || 0 };
  if (!a.seatsHeld) same.seatsHeld = { $in: [0, null] };
  if (action === 'cancel') {
    if (a.status === 'cancelled') return res.status(400).json({ error: 'Already cancelled.' });
    if ((a.paid || 0) > 0) return res.status(400).json({ error: 'Payments were recorded on this application. The Admin must remove them first.' });
    if (!await cancelApp(a, req.user.username, reason || 'Cancelled by staff.')) return changed();
    hajjNotify(a, 'hajjCancelled', { reason });
  } else if (action === 'confirm') {
    // A client's direct booking: staff confirm it and the places are taken now.
    if (a.type !== 'direct' || a.status !== 'registered') return res.status(400).json({ error: 'Only direct bookings waiting for confirmation can be confirmed.' });
    const before = await moveApp(a, ['registered'], { status: 'booked', seatsHeld: a.persons, decidedBy: req.user.username, decidedAt: new Date() }, same);
    if (!before) return changed();
    const putBack = () => HajjApplication.updateOne({ _id: a._id, status: 'booked' }, { $set: { status: 'registered', seatsHeld: 0 }, $unset: { decidedBy: 1, decidedAt: 1 } });
    let took;
    try { took = await takeSeats(a.seasonId, a.packageId, a.persons); } catch (e) { await putBack(); throw e; }
    if (!took) { await putBack(); return res.status(400).json({ error: 'Not enough places left in this package.' }); }
    hajjNotify(a, 'hajjConfirmed');
  } else if (a.type !== 'lottery') {
    return res.status(400).json({ error: 'Only lottery entries can be marked won or not won.' });
  } else if (action === 'won') {
    if (a.status !== 'registered' && a.status !== 'lost') return res.status(400).json({ error: 'Only entries waiting for the lottery can be marked as won.' });
    if (missingDocs(a.toObject())) return res.status(400).json({ error: 'Upload all the ID papers first.' });
    // Claim the entry first, then take the places; if there aren't enough, put it back as it was.
    const before = await moveApp(a, ['registered', 'lost'], { status: 'won', seatsHeld: a.persons, wonByDraw: false, decidedBy: req.user.username, decidedAt: new Date() }, same);
    if (!before) return changed();
    if (!(await takeSeats(a.seasonId, a.packageId, a.persons))) {
      // put back exactly what was there (fields that were empty are emptied again)
      const $set = { status: before.status, seatsHeld: before.seatsHeld || 0 }, $unset = {};
      ['wonByDraw', 'decidedBy', 'decidedAt'].forEach((k) => { if (before[k] === undefined || before[k] === null) $unset[k] = 1; else $set[k] = before[k]; });
      await HajjApplication.updateOne({ _id: a._id, status: 'won' }, { $set, ...(Object.keys($unset).length ? { $unset } : {}) });
      return res.status(400).json({ error: 'Not enough places left in this package.' });
    }
    hajjNotify(a, 'hajjWon');
  } else if (action === 'lost') {
    if (a.status !== 'registered' && a.status !== 'won') return res.status(400).json({ error: 'Only lottery entries can be marked as not won.' });
    if (a.status === 'won' && (a.paid || 0) > dueOf({ ...a.toObject(), status: 'lost' }) + 0.001) return res.status(400).json({ error: 'More than the lottery fee was paid on this entry. Remove those payments first.' });
    const before = await moveApp(a, [a.status], { status: 'lost', seatsHeld: 0, decidedBy: req.user.username, decidedAt: new Date() }, same);
    if (!before) return changed();
    if (before.seatsHeld) await giveSeats(a.seasonId, a.packageId, before.seatsHeld);
    hajjNotify(a, 'hajjLost');
  } else if (action === 'reopen') {
    if (!['won', 'lost'].includes(a.status)) return res.status(400).json({ error: 'Only decided lottery entries can go back to waiting.' });
    if (a.status === 'won' && (a.paid || 0) > dueOf({ ...a.toObject(), status: 'registered' }) + 0.001) return res.status(400).json({ error: 'Payments for the Hajj were recorded. Remove them first.' });
    const before = await HajjApplication.findOneAndUpdate({ _id: a._id, status: a.status, ...same },
      { $set: { status: 'registered', seatsHeld: 0 }, $unset: { decidedBy: 1, decidedAt: 1, wonByDraw: 1 } }, { new: false }).lean();
    if (!before) return changed();
    if (before.seatsHeld) await giveSeats(a.seasonId, a.packageId, before.seatsHeld);
  } else {
    return res.status(400).json({ error: 'Unknown action.' });
  }
  res.json(view(await HajjApplication.findById(a._id), { showIds: showIdsFor(req), showPhones: showPhonesFor(req) }));
}));

// POST /api/hajj/seasons/:id/draw { places, others: 'lost'|'keep' } - Admin.
// Picks winners at random among the entries still waiting, until the places (persons) are used.
// A family is drawn together. Entries whose package is full are skipped.
router.post('/seasons/:id/draw', requireAuth, requirePower('hajjSeasons'), wrap(async (req, res) => {
  if (!isId(req.params.id)) return res.status(404).json({ error: 'Season not found.' });
  const season = await HajjSeason.findById(req.params.id).lean();
  if (!season) return res.status(404).json({ error: 'Season not found.' });
  const places = parseInt((req.body || {}).places, 10);
  if (!(places > 0)) return res.status(400).json({ error: 'Enter how many people can win.' });
  const others = (req.body || {}).others === 'lost' ? 'lost' : 'keep';
  // Entries with an ID number also on another application (idCheck), or with papers missing, are left out
  // until staff sort them out (the same check as marking one "won" by hand).
  const waiting = await HajjApplication.find({ seasonId: season._id, type: 'lottery', status: 'registered' });
  // with a lottery fee, only entries that paid it (an unpaid entry made by anyone can't win a place)
  const feePaid = (a) => !(a.fee > 0) || (a.paid || 0) >= a.fee * (a.persons || 1);
  const entries = waiting.filter((a) => !a.idCheck && !missingDocs(a.toObject()) && feePaid(a));
  if (!entries.length) return res.status(400).json({ error: 'No entries are waiting for the lottery.' });
  // Fair shuffle with a cryptographic random source.
  for (let i = entries.length - 1; i > 0; i--) { const j = crypto.randomInt(i + 1); [entries[i], entries[j]] = [entries[j], entries[i]]; }
  let left = places, winners = 0, persons = 0;
  const now = new Date();
  // Each entry is claimed in one step while it is still waiting, so a second draw (or a staff
  // decision) at the same moment can never undo a winner or decide the same entry twice.
  const decide = (a, $set) => HajjApplication.updateOne({ _id: a._id, status: 'registered' }, { $set: { ...$set, decidedBy: req.user.username, decidedAt: now } });
  for (const a of entries) {
    if (a.persons <= left) {
      if (!(await decide(a, { status: 'won', seatsHeld: a.persons, wonByDraw: true })).modifiedCount) continue; // decided elsewhere just now
      // The package is full (or the database failed): put the entry back exactly as it was.
      const putBack = () => {
        const $set = { status: 'registered', seatsHeld: a.seatsHeld || 0 }, $unset = {};
        ['wonByDraw', 'decidedBy', 'decidedAt'].forEach((k) => { if (a[k] === undefined || a[k] === null) $unset[k] = 1; else $set[k] = a[k]; });
        return HajjApplication.updateOne({ _id: a._id, status: 'won' }, { $set, ...(Object.keys($unset).length ? { $unset } : {}) });
      };
      let took;
      try { took = await takeSeats(a.seasonId, a.packageId, a.persons); } catch (e) { await putBack(); throw e; }
      if (took) {
        hajjNotify(a, 'hajjWon');
        left -= a.persons; winners++; persons += a.persons;
        continue;
      }
      await putBack();
    }
    if (others === 'lost' && (await decide(a, { status: 'lost' })).modifiedCount) hajjNotify(a, 'hajjLost');
  }
  await HajjSeason.updateOne({ _id: season._id }, { $push: { draws: { at: now, by: req.user.username, places, winners, persons, others } } });
  res.json({ winners, persons, placesLeft: left, entries: entries.length, leftOut: waiting.length - entries.length });
}));

/* ---------------- payments ---------------- */

const canPay = (req, res, next) => (req.perms.admin || req.perms.payment || req.perms.hajj ? next() : res.status(403).json({ error: 'Your department cannot record payments.' }));

router.post('/applications/:id/payments', requireAuth, staffOnly, canPay, wrap(async (req, res) => {
  if (!isId(req.params.id)) return res.status(404).json({ error: 'Application not found.' });
  const a = await HajjApplication.findById(req.params.id).lean();
  if (!a) return res.status(404).json({ error: 'Application not found.' });
  if (a.status === 'cancelled') return res.status(400).json({ error: 'This application is cancelled.' });
  // The ID papers (both sides of the ID or the passport, and the 4x6 photo) come before any payment.
  if (missingDocs(a)) return res.status(400).json({ error: 'Upload all the ID papers first (ID or passport and the 4x6 photo).' });
  const b = req.body || {};
  const amount = r2(b.amount);
  const date = DATE.test(b.date || '') ? b.date : today();
  const receiptNo = text(b.receiptNo, 40);
  const due = r2(dueOf(a));
  const remaining = r2(due - (a.paid || 0));
  if (!(amount > 0)) return res.status(400).json({ error: 'Enter the amount paid.', field: 'amount' });
  if (date > today()) return res.status(400).json({ error: "The payment date can't be in the future.", field: 'date' });
  if (remaining <= 0) return res.status(400).json({ error: due ? 'Already fully paid.' : (a.type === 'direct' ? 'Confirm the booking first.' : 'Nothing to pay yet (the lottery has no fee).') });
  if (amount > remaining) return res.status(400).json({ error: `Only ${remaining} EGP is left to pay.`, field: 'amount' });
  const usedBy = await receiptUsedBy(receiptNo);
  if (usedBy) return res.status(409).json({ error: `Receipt ${receiptNo} was already recorded (${usedBy}).`, field: 'receiptNo' });
  const updated = await HajjApplication.findOneAndUpdate(
    { _id: a._id, status: a.status, paid: a.paid || 0 }, // nothing changed meanwhile
    { $push: { payments: { amount, date, method: await validPayMethod(b.method), receiptNo: receiptNo || undefined, note: text(b.note, 300) || undefined, recordedBy: req.user.username } }, $inc: { paid: amount } },
    { new: true }
  ).lean();
  if (!updated) return res.status(409).json({ error: 'The application changed meanwhile. Please try again.' });
  hajjNotify(updated, 'hajjPayment', { amount, id: updated.payments[updated.payments.length - 1]._id });
  res.status(201).json(view(updated, { showIds: showIdsFor(req), showPhones: showPhonesFor(req) }));
}));

router.delete('/applications/:id/payments/:pid', requireAuth, requirePower('deletePayments'), wrap(async (req, res) => {
  if (!isId(req.params.id) || !isId(req.params.pid)) return res.status(404).json({ error: 'Payment not found.' });
  const a = await HajjApplication.findOne({ _id: req.params.id, 'payments._id': req.params.pid }).lean();
  const p = a && a.payments.find((x) => String(x._id) === req.params.pid);
  if (!p) return res.status(404).json({ error: 'Payment not found.' });
  const updated = await HajjApplication.findOneAndUpdate({ _id: a._id, 'payments._id': p._id }, { $pull: { payments: { _id: p._id } }, $inc: { paid: -p.amount } }, { new: true }).lean();
  if (!updated) return res.status(409).json({ error: 'This payment was already removed.' }); // removed by someone else meanwhile
  if (updated.paid < 0.005) { await HajjApplication.updateOne({ _id: a._id }, { $set: { paid: 0 } }); updated.paid = 0; }
  require('../lib/audit').audit(req, 'hajj.paymentRemove', { target: a.appNo, detail: `${p.amount}${p.receiptNo ? ' receipt ' + p.receiptNo : ''} (${p.date || ''})` });
  res.json(view(updated, { showIds: showIdsFor(req), showPhones: showPhonesFor(req) }));
}));

/* ---------------- ID papers (private files) ----------------
   Clients upload their own; staff with the "hajj" power upload for anyone. Viewing needs to be the
   client themselves, the Admin, or Hajj staff whose department can see ID numbers.
   Files live outside the public folders and are only sent through these checks. */

const DOC_DIR = path.join(__dirname, '..', 'private-uploads', 'hajj');
const DOC_KINDS = ['idFront', 'idBack', 'passport', 'photo'];
const DOC_MAX = 6 * 1024 * 1024;
const docUpload = multer({ storage: multer.memoryStorage(), limits: require('../lib/security').uploadLimits(DOC_MAX) }); // fields: person, kind

// What the file really is, from its first bytes (not its name): one check for every upload.
const { sniff } = require('../lib/privateDocs');

/** The application if this person may see (mode 'view') or change ('edit') its papers. */
async function appForDocs(req, id, mode) {
  if (!isId(id)) return null;
  const a = await HajjApplication.findById(id);
  if (!a) return null;
  if (req.user.role === 'client') {
    // on a contract, only the account the contract is linked to NOW counts (not one it was unlinked from)
    if (!a.contractNo && a.username === req.user.username) return a;
    if (a.contractNo && await Contract.exists({ contractNo: a.contractNo, username: req.user.username })) return a;
    return null;
  }
  const p = await contractPermsFor(req.user);
  if (p.admin) return a;
  if (mode === 'edit') return p.hajj ? a : null;
  return (p.hajj || p.payment) && p.sections.includes('idNumber') ? a : null;
}

// After winning, a confirmed booking or a payment, the papers were checked: only staff change them then.
const papersLocked = (req, a) => req.user.role === 'client' && (['won', 'booked'].includes(a.status) || (a.paid || 0) > 0);
const LOCKED_PAPERS = 'Your papers were already checked. To change them, please contact us.';

// POST /api/hajj/applications/:id/documents  (multipart: file, person, kind)
// Who may change these papers is checked before the upload is read, so nobody else can make the server read a form.
// One upload at a time per application, so two at once can't leave a file no paper points to.
router.post('/applications/:id/documents', requireAuth, wrap(async (req, res, next) => {
  if (!(await appForDocs(req, req.params.id, 'edit'))) return res.status(404).json({ error: 'Application not found.' });
  next();
}), (req, res, next) => {
  docUpload.single('file')(req, res, (err) => {
    if (err) return res.status(400).json({ error: err.code === 'LIMIT_FILE_SIZE' ? 'The file is too big (6 MB at most).' : 'Could not read the file.' });
    next();
  });
}, wrap((req, res) => oneAtATimeFor('hajj-docs:' + req.params.id, async () => {
  const a = await appForDocs(req, req.params.id, 'edit'); // read again inside the queue
  if (!a) return res.status(404).json({ error: 'Application not found.' });
  if (a.status === 'cancelled') return res.status(400).json({ error: 'This application is cancelled.' });
  if (papersLocked(req, a)) return res.status(403).json({ error: LOCKED_PAPERS });
  const person = parseInt(req.body.person, 10);
  const kind = req.body.kind;
  if (!(person >= 0 && person < a.applicants.length)) return res.status(400).json({ error: 'Choose the person.' });
  if (!DOC_KINDS.includes(kind)) return res.status(400).json({ error: 'Choose what the paper is.' });
  const replacing = a.documents.filter((d) => d.person === person && d.kind === kind && d.uploadedBy === req.user.username).reduce((n, d) => n + (d.size || 0), 0);
  if (!(await require('../lib/privateDocs').clientHasRoom(req, req.file && req.file.size, replacing))) return res.status(400).json({ error: require('../lib/privateDocs').QUOTA_FULL });
  // saved encrypted in private-uploads/hajj/<id>, only if the disk has room (lib/privateDocs.js)
  let saved;
  try { saved = await require('../lib/privateDocs').save('hajj', String(a._id), req.file); } catch (e) { require('../lib/privateDocs').refundClientBytes(req, req.file && req.file.size); throw e; }
  const size = req.file && req.file.size;
  if (saved.error) { require('../lib/privateDocs').refundClientBytes(req, size); return res.status(400).json({ error: saved.error }); }
  const dir = path.join(DOC_DIR, String(a._id));
  // One paper of each kind per person: a new upload replaces the old one.
  const old = a.documents.filter((d) => d.person === person && d.kind === kind);
  a.documents = a.documents.filter((d) => !(d.person === person && d.kind === kind));
  a.documents.push({ person, kind, file: saved.file, mime: saved.mime, size: saved.size, originalName: text(req.file.originalname, 120), uploadedBy: req.user.username });
  try { await a.save(); } catch (e) { await require('../lib/privateDocs').remove('hajj', String(a._id), saved.file); require('../lib/privateDocs').refundClientBytes(req, size); throw e; } // no file without its paper
  for (const d of old) fs.promises.unlink(path.join(dir, d.file)).catch(() => {});
  res.status(201).json({ documents: docList(a, req.user.role !== 'client') });
})));

// GET /api/hajj/applications/:id/documents/:docId → the file itself
router.get('/applications/:id/documents/:docId', requireAuth, wrap(async (req, res) => {
  const a = await appForDocs(req, req.params.id, 'view');
  const d = a && a.documents.find((x) => String(x._id) === req.params.docId);
  if (!d) return res.status(404).json({ error: 'File not found.' });
  const full = path.join(DOC_DIR, String(a._id), path.basename(d.file));
  if (!fs.existsSync(full)) return res.status(404).json({ error: 'File not found.' });
  res.setHeader('Content-Type', d.mime || 'application/octet-stream');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('Content-Disposition', 'inline');
  res.setHeader('Content-Security-Policy', 'sandbox'); // opened directly, a crafted PDF or picture can't run anything here
  require('../lib/privateDocs').sendFileDecrypted(res, full);
}));

// DELETE /api/hajj/applications/:id/documents/:docId
router.delete('/applications/:id/documents/:docId', requireAuth, wrap(async (req, res) => {
  const a = await appForDocs(req, req.params.id, 'edit');
  const d = a && a.documents.find((x) => String(x._id) === req.params.docId);
  if (!d) return res.status(404).json({ error: 'File not found.' });
  if (papersLocked(req, a)) return res.status(403).json({ error: LOCKED_PAPERS });
  a.documents = a.documents.filter((x) => String(x._id) !== req.params.docId);
  await a.save();
  fs.promises.unlink(path.join(DOC_DIR, String(a._id), path.basename(d.file))).catch(() => {});
  res.json({ documents: docList(a, req.user.role !== 'client') });
}));

module.exports = router;
module.exports.readNationalId = readNationalId;
