const express = require('express');
const multer = require('multer');
const XLSX = require('xlsx');
const Contract = require('../models/Contract');
const User = require('../models/User');
const Reservation = require('../models/Reservation');
const mongoose = require('mongoose');
const { requireAuth, requireRole } = require('../middleware/auth');
const { computeContract, toStaffView, todayStr, normalizePhone } = require('../lib/contractCalc');
const { importContracts } = require('../lib/contractImport');
const { allContracts } = require('../lib/contractCache');
const { receiptUsedBy, nextInstallmentReceipt, giveBackInstallmentReceipt } = require('../lib/receipts');
const { buildManualContract } = require('../lib/contractManual');
const { contractPermsFor, isOwnContract, visibleSections, redactContract, redactRow, redactExportRow } = require('../lib/permissions');

const router = express.Router();

// Express 4 doesn't catch errors from async handlers on its own.
const { wrap, escapeRegex } = require('../lib/http');

// Who can do what is set per department by the Admin (lib/permissions.js, Staff tab).
// Admin always has full access. Import, export, linking and the money summary stay Admin-only.
router.use(requireAuth, wrap(async (req, res, next) => {
  req.perms = await contractPermsFor(req.user);
  const p = req.perms;
  if (!p.admin && !p.read && !p.add && p.edit === 'none' && !p.import && !p.export && !p.summary) {
    return res.status(403).json({ error: 'Your department does not have access to contracts.' });
  }
  next();
}));
// Extra powers (import / export / link / summary): Admin always, other departments if the Admin allows it.
const need = (power) => (req, res, next) => (req.perms[power]
  ? next()
  : res.status(403).json({ error: 'Your department does not have permission to do this.' }));
const canCreate = (req, res, next) => (req.perms.add ? next() : res.status(403).json({ error: 'Your department cannot add contracts.' }));
// Can list/search: everyone with read; people who can only add/edit their own see just their own contracts.
const ownOnly = (req) => !req.perms.read;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: require('../lib/security').uploadLimits(15 * 1024 * 1024, 10),
  fileFilter: (req, file, cb) => {
    const ok = /\.(xlsx|xls|csv)$/i.test(file.originalname || '');
    cb(ok ? null : Object.assign(new Error('Please upload an .xlsx, .xls or .csv file.'), { status: 400 }), ok);
  }
});

// One collator for all sorting (making a new one per comparison is very slow on 15,000 rows).
const COLLATOR = new Intl.Collator('ar', { numeric: true });


// Arabic letters that are often written interchangeably in names.
const ARABIC_VARIANTS = [
  ['ا', 'أ', 'إ', 'آ'],
  ['ه', 'ة'],
  ['ي', 'ى', 'ئ'],
  ['و', 'ؤ']
];
const VARIANT_CLASS = {};
ARABIC_VARIANTS.forEach((group) => group.forEach((ch) => { VARIANT_CLASS[ch] = `[${group.join('')}]`; }));
const ARABIC_RE = /[؀-ۿ]/;

/**
 * Regex for a name search. For Arabic text, letter variants match each other and
 * spaces are optional anywhere ("عبدالرحمن" finds "عبد الرحمن" and the other way round).
 */
function nameRegex(text) {
  if (!ARABIC_RE.test(text)) return new RegExp(escapeRegex(text), 'i');
  const chars = [...text.replace(/[ً-ٟـ]/g, '').replace(/\s+/g, '')]; // drop tashkeel, tatweel, spaces
  return new RegExp(chars.map((ch) => VARIANT_CLASS[ch] || escapeRegex(ch)).join('\\s*'));
}

/* ---------------- list ---------------- */

// Small row shape for the contracts table.
function listRow(c, comp) {
  return {
    contractNo: c.contractNo,
    ref: c.ref,
    contractDate: c.contractDate,
    clientName: c.client && c.client.name,
    phone: (c.client && c.client.phones && c.client.phones[0]) || '',
    office: c.office,
    collector: (c.team && c.team.collector) || '',
    purchaseType: c.purchaseType,
    purchasePrice: c.purchasePrice,
    totalPaid: comp.totalPaid,
    paidPercent: comp.paidPercent,
    balance: comp.installmentsBalance,
    nightsBalance: comp.nightsBalance,
    umrahStatus: c.umrahStatus,
    endOfContract: c.endOfContract,
    nextDue: comp.nextDue,
    overdueCount: comp.overdueCount,
    status: comp.status,
    gift: !!c.gift,
    blocked: !!(c.blocked && c.blocked.at),
    archived: !!(c.archived && c.archived.at),
    username: c.username || null
  };
}

const SORTABLE = new Set(['contractNo', 'contractDate', 'clientName', 'office', 'purchasePrice', 'paidPercent',
  'balance', 'nightsBalance', 'endOfContract', 'status', 'overdueCount']);

// GET /api/contracts?q=&status=&office=&purchaseType=&umrahStatus=&overdue=1&sort=-balance&page=1&limit=50
// q matches the client or spouse name, any phone, the contract number or the sheet Ref.
// Numbers (contract no., Ref, mobile) must match exactly ("301" → only 301); a * in front
// searches inside them ("*301" → 301, 1301, 3015 ...). Names always match a part.
router.get('/', wrap(async (req, res) => {
  const { q, status, office, purchaseType, umrahStatus, overdue } = req.query;
  const perms = req.perms;
  // Search, filters and sorting only use what this department may read.
  const can = (section) => perms.admin || ownOnly(req) || perms.sections.includes(section);
  const filter = {};
  if (ownOnly(req)) { filter.source = 'manual'; filter.createdBy = req.user.username; }
  if (office && can('team')) filter.office = office;
  // Collector: one name, or "__none" for contracts without a collector yet.
  const collector = String(req.query.collector || '');
  if (collector && can('team')) filter['team.collector'] = collector === '__none' ? { $in: [undefined, null, ''] } : collector;
  if (purchaseType && can('payments')) filter.purchaseType = purchaseType;
  if (umrahStatus && can('nights')) filter.umrahStatus = umrahStatus;

  // Trip filter: contracts with a booking on a trip ('any'), none at all ('none'), or on one trip (its id).
  // Declined bookings don't count. Only for those who work with bookings.
  const canTrips = canFilterByTrip(req);
  const trip = canTrips ? String(req.query.trip || '') : '';
  if (trip === 'any' || trip === 'none' || mongoose.isValidObjectId(trip)) {
    const match = { status: { $ne: 'rejected' }, contractNo: { $nin: [null, ''] } };
    if (trip !== 'any' && trip !== 'none') match.scheduleId = new mongoose.Types.ObjectId(trip);
    const booked = await Reservation.distinct('contractNo', match);
    filter.contractNo = trip === 'none' ? { $nin: booked } : { $in: booked };
  }

  const raw = String(q || '').trim().slice(0, 100);
  const partial = raw.startsWith('*');
  const text = raw.replace(/^\*+|\*+$/g, '').trim();
  // Which part to search: everything, or only the contract no., the Ref, the name or the mobile.
  const field = ['contractNo', 'ref', 'name', 'phone'].includes(req.query.field) ? req.query.field : 'all';
  const want = (f) => field === 'all' || field === f;
  // Phone typed in any form: "010 6661 6938", "+201066616938", "1066616938".
  const phoneQuery = can('client') ? normalizePhone(text) : '';
  const isNumeric = text && /^[\d\s+\-()]+$/.test(text);
  const noSpaces = text.replace(/\s+/g, '');
  if (text) {
    const nameRx = nameRegex(text);
    const or = [];
    if (want('name')) {
      or.push({ 'client.name': nameRx });
      if (can('client')) or.push({ 'client.spouseName': nameRx });
    }
    // Numbers typed with spaces or dashes still match ("34 490" → 34490).
    const idText = escapeRegex(isNumeric ? text.replace(/\D/g, '') : noSpaces);
    const idRx = partial ? new RegExp(idText, 'i') : new RegExp('^\\s*' + idText + '\\s*$', 'i');
    if (want('contractNo')) or.push({ contractNo: idRx });
    if (want('ref')) or.push({ ref: idRx });
    // Phones are stored as "01…"; match on the digits after the leading zero.
    const phoneDigits = isNumeric ? phoneQuery.replace(/^0/, '') : '';
    if (want('phone') && phoneDigits.length >= 4) or.push({ 'client.phones': partial ? new RegExp(escapeRegex(phoneDigits)) : new RegExp('^0?' + escapeRegex(phoneDigits) + '$') });
    // Nothing searchable for this field (e.g. letters in "Mobile"): no results rather than everything.
    filter.$or = or.length ? or : [{ _id: null }];
  }

  const today = todayStr();
  // With search text the database narrows it down quickly; without, use the in-memory copy
  // of all contracts (working out 15,000 contracts on every request would block the server).
  // Searched in the in-memory copy of all contracts (much faster than asking the database
  // with Arabic name patterns, and no re-computing of every match).
  const items = (await allContracts()).filter(({ c }) => matchesFilter(c, filter));
  const docs = items.map((x) => x.c);
  // Exact matches go first and are marked, with what matched: the same contract no., Ref,
  // full mobile number or full name. Several contracts can share a name or a mobile.
  const exactName = text ? new RegExp('^\\s*' + nameRegex(text).source + '\\s*$', nameRegex(text).flags) : null;
  const exactDigits = isNumeric ? text.replace(/\D/g, '') : noSpaces;
  const exactBy = new Map();
  if (text) docs.forEach((c) => {
    const by = [];
    if (want('contractNo') && String(c.contractNo).toLowerCase() === exactDigits.toLowerCase()) by.push('contractNo');
    if (want('ref') && c.ref && String(c.ref).toLowerCase() === exactDigits.toLowerCase()) by.push('ref');
    if (want('phone') && isNumeric && phoneQuery.length === 11 && ((c.client && c.client.phones) || []).includes(phoneQuery)) by.push('phone');
    if (want('name') && c.client && c.client.name && exactName.test(c.client.name)) by.push('name');
    if (by.length) exactBy.set(c.contractNo, by);
  });
  const exactNos = new Set(exactBy.keys());

  let rows = items.map(({ c, comp }) => {
    const row = listRow(c, comp);
    row._sections = visibleSections(perms, req.user, c);
    return row;
  });
  // Archived contracts only show when searched for, or with the Archived filter.
  if (status === 'archived') rows = rows.filter((r) => r.archived);
  else if (status === 'blocked') rows = rows.filter((r) => r.blocked);
  else {
    if (!text) rows = rows.filter((r) => !r.archived);
    if (status) rows = rows.filter((r) => r.status === status);
  }
  if ((overdue === '1' || overdue === 'true') && can('payments')) rows = rows.filter((r) => r.overdueCount > 0);

  // Sorting by a hidden column would leak its order, so fall back to contract no.
  const SORT_SECTION = { office: 'team', purchasePrice: 'payments', paidPercent: 'payments', balance: 'payments',
    overdueCount: 'payments', nightsBalance: 'nights', contractDate: 'contract', endOfContract: 'contract' };
  const sortParam = String(req.query.sort || (can('contract') ? '-contractDate' : '-contractNo'));
  const desc = sortParam.startsWith('-');
  let key = SORTABLE.has(sortParam.replace(/^-/, '')) ? sortParam.replace(/^-/, '') : 'contractNo';
  if (SORT_SECTION[key] && !can(SORT_SECTION[key])) key = 'contractNo';
  rows.sort((a, b) => {
    const ea = exactNos.has(a.contractNo), eb = exactNos.has(b.contractNo);
    if (ea !== eb) return ea ? -1 : 1;
    const x = a[key], y = b[key];
    if (x === y) return 0;
    if (x === undefined || x === null || x === '') return 1;
    if (y === undefined || y === null || y === '') return -1;
    const cmp = typeof x === 'number' && typeof y === 'number' ? x - y : COLLATOR.compare(String(x), String(y));
    return desc ? -cmp : cmp;
  });
  rows.forEach((r) => { if (exactNos.has(r.contractNo)) { r.exact = true; r.exactBy = exactBy.get(r.contractNo); } });

  // idsOnly=1: just the contract numbers of every result (to select all of them at once).
  if (req.query.idsOnly === '1') return res.json({ total: rows.length, contractNos: rows.slice(0, MAX_BULK).map((r) => r.contractNo) });

  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 50, 1), 500);
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const offices = can('team') ? (await Contract.distinct('office')).filter(Boolean).sort() : [];
  res.json({
    total: rows.length,
    page,
    pages: Math.max(1, Math.ceil(rows.length / limit)),
    rows: rows.slice((page - 1) * limit, page * limit).map((r) => {
      const { _sections, ...row } = r;
      return redactRow(row, _sections);
    }),
    offices,
    trips: canTrips ? await bookedTrips() : [], // choices for the trip filter
    ownOnly: ownOnly(req) // true when this department only sees contracts it added
  });
}));

/** The list's database filter, checked in memory (only what the list ever uses: equal values,
 *  $in / $nin, regular expressions on text or lists of text, dotted paths and $or). */
const pathValue = (c, key) => key.split('.').reduce((o, k) => (o == null ? undefined : o[k]), c);
function matchesFilter(c, filter) {
  return Object.entries(filter).every(([k, want]) => {
    if (k === '$or') return want.some((cond) => matchesFilter(c, cond));
    if (k === '_id') return want !== null && String(c._id) === String(want);
    const v = pathValue(c, k);
    if (want instanceof RegExp) return Array.isArray(v) ? v.some((x) => want.test(String(x))) : v != null && want.test(String(v));
    if (want && typeof want === 'object') {
      if (Array.isArray(want.$in)) return want.$in.includes(v);
      if (Array.isArray(want.$nin)) return !want.$nin.includes(v);
      return false;
    }
    return v === want;
  });
}

// Admin, Managers (they confirm bookings) and departments that book or ask for discounts.
function canFilterByTrip(req) {
  return !!(req.perms.admin || req.perms.reserve || req.perms.discount || req.perms.bookings);
}

// Trips that have bookings on contracts, with how many contracts each, soonest first.
async function bookedTrips() {
  const list = await Reservation.find({ status: { $ne: 'rejected' }, contractNo: { $nin: [null, ''] }, scheduleId: { $ne: null } })
    .select('scheduleId contractNo destination start end').lean();
  const byTrip = new Map();
  for (const r of list) {
    const id = String(r.scheduleId);
    if (!byTrip.has(id)) byTrip.set(id, { _id: id, destination: r.destination, start: r.start, end: r.end, contracts: new Set() });
    byTrip.get(id).contracts.add(r.contractNo);
  }
  return [...byTrip.values()]
    .map((x) => ({ ...x, contracts: x.contracts.size }))
    .sort((a, b) => String(a.start).localeCompare(String(b.start)));
}

/* ---------------- add a contract by hand ---------------- */

// The next Ref for a new contract: the largest numeric Ref + 1.
async function nextRef() {
  const top = await Contract.aggregate([
    { $match: { ref: { $regex: /^\s*\d+\s*$/ } } },
    { $group: { _id: null, max: { $max: { $toLong: { $trim: { input: '$ref' } } } } } }
  ]);
  return String(Number((top[0] && top[0].max) || 0) + 1);
}

// GET /api/contracts/next-ref → { ref }  (shown in the New contract form)
router.get('/next-ref', canCreate, wrap(async (req, res) => {
  res.json({ ref: await nextRef() });
}));

/* ---------------- collectors ---------------- */

// GET /api/contracts/collectors → the employees marked "Collector" in the Staff tab (active ones),
// for the Collector list on contracts. [{ username, name }]
async function collectorList() {
  const all = await require('../lib/permissions').loadAll();
  // Ticked "Collector" in their access, or in the Collector department as an employee.
  const names = Object.entries(all).filter(([, a]) => a.collector).map(([u]) => u);
  const users = await User.find({ $or: [{ username: { $in: names } }, { department: 'collector', level: 'employee' }], role: { $nin: ['client', 'admin'] }, isApproved: { $ne: false } }).select('username name').lean();
  return users.map((u) => ({ username: u.username, name: u.name || u.username })).sort((a, b) => COLLATOR.compare(a.name, b.name));
}
router.get('/collectors', wrap(async (req, res) => { res.json(await collectorList()); }));

const MAX_BULK = 5000;
// The collector to save: '' (none) or the name of an employee marked Collector.
async function validCollector(v) {
  const name = String(v == null ? '' : v).trim();
  if (!name) return { name: '' };
  return (await collectorList()).some((x) => x.name === name) ? { name } : { error: 'Choose a collector from the list (employees marked "Collector" in the Staff tab).' };
}

// PUT /api/contracts/:contractNo/collector { collector }  - collection supervisor ("assignCollector")
router.put('/:contractNo/collector', need('assignCollector'), wrap(async (req, res) => {
  const v = await validCollector(req.body && req.body.collector);
  if (v.error) return res.status(400).json({ error: v.error });
  const update = v.name ? { $set: { 'team.collector': v.name, updatedBy: req.user.username } } : { $unset: { 'team.collector': 1 }, $set: { updatedBy: req.user.username } };
  const was = await Contract.findOneAndUpdate({ contractNo: req.params.contractNo, gift: { $ne: true } }, update, { new: false }).lean();
  if (!was) return res.status(404).json({ error: 'Contract not found.' });
  require('../lib/audit').audit(req, 'contract.collector', { target: was.contractNo, detail: `${(was.team && was.team.collector) || '-'} -> ${v.name || '-'}` });
  res.json(contractReply(req, await Contract.findById(was._id).lean()));
}));

// POST /api/contracts/collector-bulk { contractNos: [...], collector }  - the same collector for many contracts
router.post('/collector-bulk', need('assignCollector'), wrap(async (req, res) => {
  const nos = [...new Set((Array.isArray(req.body && req.body.contractNos) ? req.body.contractNos : []).map(String))];
  if (!nos.length) return res.status(400).json({ error: 'Select the contracts first.' });
  if (nos.length > MAX_BULK) return res.status(400).json({ error: `At most ${MAX_BULK} contracts at once.` });
  const v = await validCollector(req.body.collector);
  if (v.error) return res.status(400).json({ error: v.error });
  const update = v.name ? { $set: { 'team.collector': v.name, updatedBy: req.user.username } } : { $unset: { 'team.collector': 1 }, $set: { updatedBy: req.user.username } };
  const r = await Contract.updateMany({ contractNo: { $in: nos }, gift: { $ne: true } }, update);
  require('../lib/audit').audit(req, 'contract.collectorBulk', { target: `${r.modifiedCount} contract(s)`, detail: `-> ${v.name || '-'}: ${nos.slice(0, 30).join(', ')}${nos.length > 30 ? ' ...' : ''}` });
  res.json({ updated: r.modifiedCount, matched: r.matchedCount, collector: v.name });
}));

/* ---------------- the same client on other contracts ---------------- */

// Contracts of the same person: any of these mobiles, or the same national ID (digits only).
async function sameClientContracts({ phones = [], idNumber = '' }, exceptNo) {
  const want = [...new Set(phones.map(normalizePhone).filter((p) => /^01\d{9}$/.test(p)))];
  const id = String(idNumber || '').replace(/\D/g, '');
  if (!want.length && id.length < 6) return [];
  // Found by the secure lookup codes of the (encrypted) mobiles and national ID.
  const or = [];
  want.forEach((p) => { const fp = Contract.fingerprintOf(p, 'digits'); if (fp) or.push({ 'client.phonesFp': fp }); or.push({ 'client.phones': p }); });
  if (id.length >= 6) { const fp = Contract.fingerprintOf(id, 'digits'); if (fp) or.push({ 'client.idFp': fp }); or.push({ 'client.idNumber': id }); }
  const docs = await Contract.find({ $or: or, gift: { $ne: true }, ...(exceptNo ? { contractNo: { $ne: exceptNo } } : {}) })
    .select('-sheet -remarks -sheetNotes -comments -payments -extensions').limit(50).lean();
  const out = docs.map((c) => {
    const cl = c.client || {};
    const byPhone = (cl.phones || []).some((p) => want.includes(normalizePhone(p)));
    const byId = id.length >= 6 && String(cl.idNumber || '').replace(/\D/g, '') === id;
    return { c, by: [...(byId ? ['id'] : []), ...(byPhone ? ['phone'] : [])] };
  }).filter((x) => x.by.length);
  // Same national ID first, then contracts with a website account, then the newest.
  return out.sort((a, b) => (b.by.includes('id') - a.by.includes('id')) || (!!b.c.username - !!a.c.username) || String(b.c.contractDate || '').localeCompare(String(a.c.contractDate || '')));
}

// GET /api/contracts/same-client?phones=010...,011...&id=2850...  (people who add contracts)
// → other contracts of this client, so the New Contract form can offer their details and website account.
router.get('/same-client', canCreate, wrap(async (req, res) => {
  // Search only by what this person may see: phones need the client section, the national ID its own section.
  const may = (s) => req.perms.admin || (req.perms.sections || []).includes(s);
  const phones = may('client') ? String(req.query.phones || '').split(',').slice(0, 3) : [];
  const idNumber = may('idNumber') ? String(req.query.id || '') : '';
  const found = (await sameClientContracts({ phones, idNumber }, String(req.query.except || ''))).slice(0, 5);
  const users = await User.find({ username: { $in: found.map((x) => x.c.username).filter(Boolean) }, role: 'client' }).select('username name').lean();
  const nameOf = Object.fromEntries(users.map((u) => [u.username, u.name]));
  res.json(found.map(({ c, by }) => {
    const sections = visibleSections(req.perms, req.user, c);
    // Someone who may not open this contract learns only that it exists (no name: a mobile or ID typed in
    // must not tell them whose it is).
    const mayOpen = req.perms.read || isOwnContract(req.user, c);
    const cl = c.client || {};
    const client = mayOpen ? { name: cl.name } : {};
    if (sections.includes('client')) Object.assign(client, { spouseName: cl.spouseName, job: cl.job, nationality: cl.nationality, phones: cl.phones, email: cl.email, address: cl.address, area: cl.area });
    if (sections.includes('idNumber')) Object.assign(client, { idType: cl.idType, idNumber: cl.idNumber });
    return {
      contractNo: c.contractNo, ref: c.ref, contractDate: sections.includes('contract') ? c.contractDate : undefined, by, client,
      // the website account (only an account that still exists)
      account: c.username && nameOf[c.username] !== undefined ? { username: c.username, ...(mayOpen ? { name: nameOf[c.username] } : {}) } : null
    };
  }));
}));

// New contracts are saved one at a time, so two people saving together never get the same Ref.
let createQueue = Promise.resolve();
const oneAtATime = (fn) => { const run = createQueue.then(fn, fn); createQueue = run.catch(() => {}); return run; };

// POST /api/contracts  (Admin + HR)  body: the "New contract" form as nested JSON
// refAuto: true = the Ref is the one the form suggested; it is given again at save time
// (largest + 1), in case someone else saved a contract in between.
router.post('/', canCreate, wrap(async (req, res) => {
  const { doc, errors } = buildManualContract(req.body, req.user.username);
  if (errors) return res.status(400).json({ error: 'Please fix the highlighted fields.', fields: errors });
  // Money received, discounts and the collector take the same powers as editing them (quick edit, full edit):
  // without the power they start empty.
  for (const p of Object.keys(EDIT_POWER)) {
    if (req.perms.admin || req.perms[EDIT_POWER[p]]) continue;
    const [a, b] = p.split('.');
    if (b) { if (doc[a]) delete doc[a][b]; } else delete doc[a];
  }
  if (doc.team && doc.team.collector) {
    const ok = await validCollector(doc.team.collector);
    if (ok.error) return res.status(400).json({ error: ok.error, field: 'team.collector' });
  }
  // linkUsername: put the new contract on the client's website account. Allowed when that account
  // is already on another contract with the same mobile / national ID (or with the "link" access).
  const linkTo = String(req.body.linkUsername || '').trim().toLowerCase();
  if (linkTo) {
    const user = await User.findOne({ username: linkTo, role: 'client' }).select('username').lean();
    if (!user) return res.status(400).json({ error: 'That website account was not found.' });
    const same = await sameClientContracts({ phones: (doc.client && doc.client.phones) || [], idNumber: doc.client && doc.client.idNumber });
    // without the link power, the account must be on another contract this employee may open: phones typed into
    // the new contract alone are no proof it is the same client
    const mayOpen = (x) => req.perms.read || isOwnContract(req.user, x.c);
    if (!req.perms.link && !same.some((x) => x.c.username === linkTo && mayOpen(x))) {
      return res.status(403).json({ error: 'This account is not on another contract of the same client.' });
    }
    doc.username = linkTo;
  }
  if (await Contract.exists({ contractNo: doc.contractNo })) {
    return res.status(409).json({ error: `Contract ${doc.contractNo} already exists.`, fields: { contractNo: 'This contract number already exists.' } });
  }
  const out = await oneAtATime(async () => {
    if (req.body.refAuto || !doc.ref) doc.ref = await nextRef();
    else if (await Contract.exists({ ref: doc.ref })) {
      return { status: 409, body: { error: `Ref ${doc.ref} is already used by another contract.`, fields: { ref: `This Ref is already used. The next free Ref is ${await nextRef()}.` } } };
    }
    try {
      const c = await Contract.create(doc);
      if (c.username) {
        notify({ username: c.username }, 'linked', { id: c.contractNo, contractNo: c.contractNo });
        require('../lib/audit').audit(req, 'contract.link', { target: c.contractNo, detail: '@' + c.username + ' (new contract)' });
      }
      return { status: 201, body: toStaffView(c) }; // the person who added it may always see it in full
    } catch (e) {
      if (e.code === 11000) return { status: 409, body: { error: `Contract ${doc.contractNo} already exists.`, fields: { contractNo: 'This contract number already exists.' } } };
      throw e;
    }
  });
  res.status(out.status).json(out.body);
}));

/**
 * Who may change this contract:
 * - quickEdit: Admin, any contract (the short edit form).
 * - fullEdit: the whole "New contract" form again, only for contracts added on the website,
 *   by the Admin or by the HR employee who added it.
 */
function permissionsFor(user, c, perms) {
  const editAll = perms.admin || perms.edit === 'all';
  const editOwn = perms.edit === 'own' && isOwnContract(user, c);
  return {
    quickEdit: editAll,                                     // short edit form, any contract
    fullEdit: c.source === 'manual' && (editAll || editOwn) // full form, website-added contracts
  };
}

// PUT /api/contracts/:contractNo/full  body: the full contract form (same as POST /api/contracts)
router.put('/:contractNo/full', wrap(async (req, res) => {
  const existing = await Contract.findOne({ contractNo: req.params.contractNo }).lean();
  if (!existing) return res.status(404).json({ error: 'Contract not found.' });
  if (!permissionsFor(req.user, existing, req.perms).fullEdit) {
    return res.status(403).json({ error: 'You can only edit contracts you added yourself.' });
  }
  // The contract number can't change; keep the original owner as the default account owner.
  const body = { ...(req.body || {}), contractNo: existing.contractNo };
  // "Nights & trips" is no longer on the form: always keep what the contract already has.
  ['nightsUsed', 'reservedNights', 'umrahStatus', 'umrahFees', 'hajj'].forEach((k) => { body[k] = existing[k]; });
  const { doc, errors } = buildManualContract(body, existing.createdBy || req.user.username);
  if (errors) return res.status(400).json({ error: 'Please fix the highlighted fields.', fields: errors });
  // The same powers as the quick edit: money received, the collector and cancelling stay as they are for
  // someone without that power (the form always sends every field, so this keeps, never refuses).
  const keep = (p) => {
    const v = pathValue(existing, p), [a, b] = p.split('.');
    if (b) doc[a] = { ...(doc[a] || {}), [b]: v }; else doc[a] = v;
  };
  Object.keys(EDIT_POWER).forEach((p) => { if (!req.perms.admin && !req.perms[EDIT_POWER[p]]) keep(p); });
  // Someone editing only their own contracts can't move its end later (that is a paid extension).
  const editAll = req.perms.admin || req.perms.edit === 'all';
  if (!editAll && existing.endOfContract && doc.endOfContract && doc.endOfContract > existing.endOfContract) doc.endOfContract = existing.endOfContract;
  // Once money came in, someone editing only their own contracts can't change what it costs or what it gives
  // (that would cut the client's debt or add nights): those fields are kept. Before, they can fix their typing.
  const paidSome = (existing.payments || []).length || (existing.depositCollected || 0) > 0 || (existing.installmentsCollected || 0) > 0;
  if (!editAll && paidSome) ['purchasePrice', 'purchaseType', 'deposit', 'installmentPlan', 'installmentEveryMonths', 'firstDueDate', 'nights', 'hotelsLevel', 'yearsOfContract', 'pax', 'giftsAllowed'].forEach(keep);
  const newCollector = doc.team && doc.team.collector;
  if (newCollector && newCollector !== pathValue(existing, 'team.collector')) {
    const ok = await validCollector(newCollector);
    if (ok.error) return res.status(400).json({ error: ok.error, field: 'team.collector' });
  }

  // Replace what the form manages; keep the link, who added it, status flags and sheet-only fields.
  const KEEP = new Set(['contractNo', 'source', 'createdBy', 'isActive']);
  const $set = {}, $unset = {};
  for (const [k, v] of Object.entries(doc)) {
    if (KEEP.has(k)) continue;
    if (v === undefined) $unset[k] = 1; else $set[k] = v;
  }
  $set.updatedBy = req.user.username;
  const update = { $set };
  if (Object.keys($unset).length) update.$unset = $unset;
  const c = await Contract.findOneAndUpdate({ _id: existing._id }, update, { new: true, runValidators: true }).lean();
  // Security log, as for the quick edit: which fields changed; money, nights and dates with old -> new.
  const PRIVATE = /^(client|remarks|sheetNotes|comments)/;
  const changed = [...Object.keys($set), ...Object.keys($unset)].filter((k) => k !== 'updatedBy' && !sameValue(existing[k], c[k]))
    .map((k) => (PRIVATE.test(k) || (c[k] && typeof c[k] === 'object') ? k : `${k}: ${existing[k] ?? ''} -> ${c[k] ?? ''}`));
  if (changed.length) require('../lib/audit').audit(req, 'contract.edit', { target: c.contractNo, detail: 'full edit: ' + changed.join('; ') });
  const sections = visibleSections(req.perms, req.user, c);
  res.json({ ...redactContract(toStaffView(c), sections), visibleSections: sections, permissions: permissionsFor(req.user, c, req.perms) });
}));

/* ---------------- summary ---------------- */

router.get('/summary', need('summary'), wrap(async (req, res) => {
  const today = todayStr();
  const items = (await allContracts()).filter(({ c }) => !c.gift); // gift guests aren't sales
  const s = {
    count: items.length,
    byStatus: { active: 0, paid: 0, finished: 0, expired: 0, cancelled: 0 },
    purchasePrice: 0, deposits: 0, depositsCollected: 0,
    totalInstallments: 0, installmentsCollected: 0, collected: 0, balance: 0,
    nights: 0, nightsUsed: 0, nightsBalance: 0,
    overdueContracts: 0, overdueAmount: 0, linked: 0
  };
  for (const { c, comp } of items) {
    s.byStatus[comp.status] = (s.byStatus[comp.status] || 0) + 1;
    s.purchasePrice += c.purchasePrice || 0;
    s.deposits += c.deposit || 0;
    s.depositsCollected += c.depositCollected || 0;
    s.totalInstallments += comp.totalInstallments;
    s.installmentsCollected += c.installmentsCollected || 0;
    s.collected += comp.totalPaid;
    s.balance += comp.installmentsBalance;
    s.nights += c.nights || 0;
    s.nightsUsed += c.nightsUsed || 0;
    s.nightsBalance += comp.nightsBalance;
    if (comp.overdueCount > 0) { s.overdueContracts++; s.overdueAmount += comp.overdueAmount; }
    if (c.username) s.linked++;
  }
  res.json(s);
}));

/* ---------------- import / export ---------------- */

// POST /api/contracts/import?dryRun=true  (multipart, field "file")
router.post('/import', need('import'), (req, res, next) => {
  upload.single('file')(req, res, (err) => {
    if (err) return res.status(err.status || 400).json({ error: err.message });
    next();
  });
}, wrap(async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No file uploaded.' });
  const dryRun = req.query.dryRun === 'true' || req.query.dryRun === '1';
  try {
    const report = await importContracts(req.file.buffer, { dryRun });
    if (!dryRun) require('../lib/audit').audit(req, 'contracts.import', { detail: (() => { const n = (v) => (Array.isArray(v) ? v.length : Number(v) || 0); return `${n(report.toCreate)} new, ${n(report.toUpdate)} updated`; })() });
    // which fields differ from what is stored tells whether a guessed value matches a hidden one: only for staff
    // who may see every section (the contract numbers are in the importer's own file anyway)
    const seesAll = req.perms.admin || (req.perms.read && require('../lib/permissions').SECTIONS.every((x) => req.perms.sections.includes(x)));
    if (!seesAll) report.toUpdate = report.toUpdate.map((u) => ({ contractNo: u.contractNo, fields: [] }));
    res.json(report);
  } catch (err) {
    res.status(400).json({ error: 'Could not read that file: ' + err.message });
  }
}));

// GET /api/contracts/export - current data as .xlsx, with the same headers the importer reads.
router.get('/export', need('export'), wrap(async (req, res) => {
  const today = todayStr();
  const docs = await Contract.find({}).sort({ contractDate: 1 }).lean();
  const PURCHASE_AR = { installments: 'تقسيط', cash: 'كاش' };
  const UMRAH_AR = { booked: 'حجز', used: 'تم الاستخدام' };
  const b = (v) => (v ? 1 : '');

  const seesCancel = req.perms.admin || req.perms.sections.includes('cancellation');
  const rows = docs.map((c) => {
    const comp = computeContract(c, today);
    const cl = c.client || {};
    const phones = cl.phones || [];
    const row = {
      Ref: c.ref, ContractNo: c.contractNo, ContractDate: c.contractDate,
      ReportNo: c.reportNo, ReportDate: c.reportDate, ClientType: c.clientType, HotelsLevel: c.hotelsLevel,
      ClientName: cl.name, WifeName: cl.spouseName, Job: cl.job, Nationality: cl.nationality,
      Address: cl.address, Area: cl.area, E_Mail: cl.email,
      Phone1: phones[0], Phone2: phones[1], Phone3: phones[2],
      IDType: cl.idType, IDNumber: cl.idNumber,
      Pax: c.pax, Nights: c.nights, Omras_FromSoldNights: c.umrahCount, YearsOfContract: c.yearsOfContract,
      EndOfContract: c.endOfContract, ContractDelivery: c.delivery && c.delivery.method,
      ContractDeliveryDate: c.delivery && c.delivery.date, Remarks: c.remarks,
      KindOfPurchase: PURCHASE_AR[c.purchaseType] || '', Every: c.installmentEveryMonths,
      PurchasePrice: c.purchasePrice, Deposit: c.deposit, DepositPartsCollected_Total: comp.depositCollected,
      TotalInstallments: comp.totalInstallments, Discounts: c.discounts,
      NoOfCollected: comp.installmentsPaidCount, CollectedInstallments: comp.installmentsCollected,
      Balance: comp.installmentsBalance, TotalPayments: comp.totalPaid,
      TotalPaidManualToCancel: c.cancellation && c.cancellation.totalPaid,
      // the website cancel reason belongs to the Cancellation section; the sheet's own note column to Notes
      CancelationReason: (seesCancel && c.cancellation && c.cancellation.reason) || c.sheetNotes,
      CancelationFees: c.cancellation && c.cancellation.fees,
      RefundedAmount: c.cancellation && c.cancellation.refunded,
      UsedNightsCost_Cancelation: c.cancellation && c.cancellation.usedNightsCost,
      FirstDueDate: c.firstDueDate,
      NextCheckAmount: c.nextDue && c.nextDue.amount, NextDueDate: c.nextDue && c.nextDue.date,
      OfficeRef: c.officeRef, Office: c.office, CSOffice: c.csOffice,
      CollectionSV: c.team && c.team.collectionSupervisor, Collector: c.team && c.team.collector,
      Sales: c.team && c.team.sales, CurrentAccount: c.accountOwner,
      UsedNights: c.nightsUsed, BalanceNights: comp.nightsBalance, ReservedNights: c.reservedNights,
      TotalOmrasFees: c.umrahFees && c.umrahFees.total, TotalOmrasPaidFees: c.umrahFees && c.umrahFees.paid,
      LastTripNo: c.lastTrip && c.lastTrip.no, LastTripDate: c.lastTrip && c.lastTrip.date,
      LastUse: c.lastUse, OmraStatus: UMRAH_AR[c.umrahStatus] || '',
      UsedHajj: c.hajj && c.hajj.used, BalanceHajj: c.hajj && c.hajj.balance,
      SentToAlx: b(c.sentToAlex), Active: c.isActive ? 1 : 0,
      UC: b(c.flags && c.flags.UC), Full: b(c.flags && c.flags.Full), PC: b(c.flags && c.flags.PC), CXL: b(c.flags && c.flags.CXL),
      Status: comp.status, LinkedAccount: c.username || ''
    };
    (c.installmentPlan || []).slice(0, 10).forEach((p, i) => { row['NPs' + (i + 1)] = p.count; row['Amount' + (i + 1)] = p.amount; });
    // Only the sections this department can read (the Admin gets everything).
    return req.perms.admin ? row : redactExportRow(row, req.perms.sections);
  });

  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');
  const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename="contracts-${today}.xlsx"`);
  require('../lib/audit').audit(req, 'contracts.export', { detail: `${rows.length} contracts` });
  res.send(buf);
}));

// GET /api/contracts/link-accounts - client accounts to choose from when linking (needs "link").
router.get('/link-accounts', need('link'), wrap(async (req, res) => {
  const clients = (await User.find({ role: 'client' }).select('username name phone').lean()).sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''), 'ar'));
  res.json(clients.map((u) => ({ username: u.username, name: u.name, phone: u.phone })));
}));

/* ---------------- one contract ---------------- */

// Client accounts whose phone matches one of the contract's phones (suggested links, never automatic).
async function suggestedAccounts(contract) {
  const phones = new Set((contract.client && contract.client.phones) || []);
  if (!phones.size) return [];
  const clients = await User.find({ role: 'client' }).select('username name phone').lean();
  return clients
    .filter((u) => u.username !== contract.username && phones.has(normalizePhone(u.phone)))
    .map((u) => ({ username: u.username, name: u.name }));
}

router.get('/:contractNo', wrap(async (req, res) => {
  const c = await Contract.findOne({ contractNo: req.params.contractNo }).lean();
  // Same answer for "doesn't exist" and "not allowed", so contract numbers can't be probed.
  if (!c || (!req.perms.read && !isOwnContract(req.user, c))) return res.status(404).json({ error: 'Contract not found.' });
  const sections = visibleSections(req.perms, req.user, c);
  let linkedAccount = null, suggested = [];
  if (sections.includes('account')) {
    // the account's own details (name, phone, email) only for staff who may read contracts or link accounts,
    // not merely because they added this contract
    if (c.username && (req.perms.admin || req.perms.read || req.perms.link)) linkedAccount = await User.findOne({ username: c.username }).select('username name phone email photo.at').lean();
    // only for staff who can link: otherwise typing phones into an own contract would look up whose they are
    if (req.perms.admin || req.perms.link) suggested = await suggestedAccounts(c);
  }
  // Gift guests that came with this contract (each pays only ticket, visa and barcode).
  const giftGuests = c.gift ? [] : await Contract.find({ giftOf: c.contractNo, gift: true }).select('contractNo client.name giftNote').lean();
  res.json({
    giftGuests: giftGuests.map((g) => ({ contractNo: g.contractNo, name: g.client && g.client.name, note: g.giftNote })),
    giftsLimit: c.gift ? 0 : require('../lib/gifts').giftsAllowedOf(c),
    ...redactContract({ ...toStaffView(c), linkedAccount, suggestedAccounts: suggested }, sections),
    visibleSections: sections,
    permissions: permissionsFor(req.user, c, req.perms)
  });
}));

/** A contract as this employee may see it (hidden sections removed), with what they may do on it. */
const contractReply = (req, c) => {
  const sections = visibleSections(req.perms, req.user, c);
  return { ...redactContract(toStaffView(c), sections), visibleSections: sections, permissions: permissionsFor(req.user, c, req.perms) };
};

// Fields staff may edit by hand. Keys are dotted paths; values convert the input.
// '' clears a field; undefined means "invalid".
const toNum = (v) => (v === '' || v === null ? '' : v === undefined ? undefined : Number(v));
const toStr = (v) => (v === null || v === undefined ? undefined : String(v).trim());
const toBool = (v) => v === true || v === 'true' || v === 1 || v === '1';
const toDateStr = (v) => {
  if (v === '' || v === null) return '';
  return /^\d{4}-\d{2}-\d{2}$/.test(String(v)) ? String(v) : undefined;
};
const EDITABLE = {
  'client.name': toStr, 'client.spouseName': toStr, 'client.job': toStr, 'client.address': toStr,
  'client.area': toStr, 'client.email': toStr,
  endOfContract: toDateStr, remarks: toStr, sheetNotes: toStr,
  depositCollected: toNum, installmentsCollected: toNum, installmentsPaidCount: toNum, discounts: toNum,
  nights: toNum, nightsUsed: toNum, reservedNights: toNum,
  office: toStr, csOffice: toStr, accountOwner: toStr,
  'team.collectionSupervisor': toStr, 'team.collector': toStr, 'team.sales': toStr,
  umrahStatus: (v) => (['booked', 'used', ''].includes(v) ? v : undefined),
  hajjType: toStr,
  // how many gift guests the contract can bring (0-20)
  giftsAllowed: (v) => { const n = toNum(v); return n === '' || (Number.isInteger(n) && n >= 0 && n <= 20) ? n : undefined; },
  isActive: toBool, 'flags.CXL': toBool
};

// The contract section each quick-edit field belongs to, and the extra power some need to change.
const EDIT_SECTION = {
  'client.spouseName': 'client', 'client.job': 'client', 'client.address': 'client', 'client.area': 'client', 'client.email': 'client', 'client.phones': 'client',
  endOfContract: 'contract', giftsAllowed: 'contract', remarks: 'notes', sheetNotes: 'notes',
  depositCollected: 'payments', installmentsCollected: 'payments', installmentsPaidCount: 'payments', discounts: 'payments',
  nights: 'nights', nightsUsed: 'nights', reservedNights: 'nights', umrahStatus: 'nights', hajjType: 'nights',
  office: 'team', csOffice: 'team', accountOwner: 'team', 'team.collectionSupervisor': 'team', 'team.collector': 'team', 'team.sales': 'team',
  isActive: 'team', 'flags.CXL': 'team'
};
const EDIT_POWER = { depositCollected: 'installments', installmentsCollected: 'installments', installmentsPaidCount: 'installments', discounts: 'installments',
  'team.collector': 'assignCollector', 'flags.CXL': 'cancelContract' };
const blank = (v) => v === undefined || v === null || v === '' || v === false || (Array.isArray(v) && !v.length);
const sameValue = (a, b) => (blank(a) && blank(b)) || JSON.stringify(a) === JSON.stringify(b);

router.put('/:contractNo', wrap(async (req, res) => {
  if (!(req.perms.admin || req.perms.edit === 'all')) {
    return res.status(403).json({ error: 'Your department cannot edit contracts.' });
  }
  const doc = await Contract.findOne({ contractNo: req.params.contractNo }); // not lean: client details are decrypted on load
  if (!doc) return res.status(404).json({ error: 'Contract not found.' });
  const current = doc.toObject();
  const sections = visibleSections(req.perms, req.user, current);
  const body = { ...(req.body || {}) };
  if ('client.phones' in body) {
    const list = Array.isArray(body['client.phones']) ? body['client.phones'] : String(body['client.phones']).split(/[,\s]+/);
    body['client.phones'] = [...new Set(list.map(normalizePhone).filter(Boolean))];
  }
  const $set = {}, $unset = {}, changed = [];
  for (const path of [...Object.keys(EDITABLE), 'client.phones']) {
    if (!(path in body)) continue;
    const v = path === 'client.phones' ? body[path] : EDITABLE[path](body[path]);
    if (v === undefined) return res.status(400).json({ error: `Invalid value for ${path}.` });
    if (typeof v === 'number' && !isFinite(v)) return res.status(400).json({ error: `Invalid number for ${path}.` });
    const was = pathValue(current, path);
    if (sameValue(v, was)) continue;
    const section = EDIT_SECTION[path];
    // A hidden section: the form had nothing to show, so what it sends is not a change (never wipes data).
    if (section && !sections.includes(section)) continue;
    if (EDIT_POWER[path] && !req.perms.admin && !req.perms[EDIT_POWER[path]]) {
      return res.status(403).json({ error: 'You can see this field but not change it. Ask someone with that power.', field: path });
    }
    if (path === 'team.collector' && v) {
      const ok = await validCollector(v);
      if (ok.error) return res.status(400).json({ error: ok.error, field: path });
    }
    if (v === '' || (Array.isArray(v) && !v.length)) $unset[path] = 1; else $set[path] = v;
    // Security log: which fields changed; numbers and dates with old -> new, never client details.
    changed.push(section === 'client' || path === 'client.name' || section === 'notes' ? path : `${path}: ${was ?? ''} -> ${v}`);
  }
  if (!changed.length) return res.json(contractReply(req, current)); // nothing changed
  $set.updatedBy = req.user.username;
  const update = { $set };
  if (Object.keys($unset).length) update.$unset = $unset;
  const c = await Contract.findOneAndUpdate({ _id: current._id }, update, { new: true, runValidators: true }).lean();
  require('../lib/audit').audit(req, 'contract.edit', { target: c.contractNo, detail: changed.join('; ') });
  res.json(contractReply(req, c)); // only the sections this employee may see
}));

/* ---------------- money received on the website (deposit, installments, extensions) ---------------- */
const { addToSheet, dropFromSheets, duesPaid, splitByDues } = require('../lib/collectionSheets');
// Every payment goes on the recorder's collection sheet; the payment itself is already saved either way.
async function toSheet(req, contractNo, p, dues) {
  try { await addToSheet(req.user, contractNo, p, dues); } catch (e) {
    console.error('Collection sheet:', e.message);
    // not on any sheet, so no print would ever settle it: count it as paid now
    if (p.pending) await Contract.updateOne({ contractNo, 'payments._id': p._id }, { $unset: { 'payments.$.pending': 1 }, $inc: { __v: 1 } });
  }
}

const { validPayMethod } = require('../lib/dropdowns');
const r2 = (v) => Math.round((Number(v) || 0) * 100) / 100;
const DATE_RX = /^\d{4}-\d{2}-\d{2}$/;
const isDay = (s) => DATE_RX.test(s) && new Date(s + 'T00:00:00Z').toISOString().slice(0, 10) === s; // rejects 2027-02-31

// The contract, if this person may record payments on it ("installments" power and can open it).
async function payableContract(req) {
  if (!req.perms.installments) return { status: 403, error: 'Your account cannot record contract payments.' };
  const c = await Contract.findOne({ contractNo: req.params.contractNo });
  if (!c || (!req.perms.read && !isOwnContract(req.user, c))) return { status: 404, error: 'Contract not found.' };
  return { c };
}

// POST /api/contracts/:contractNo/payments { kind: 'deposit'|'installment', amount, date, method, receiptNo, note }
router.post('/:contractNo/payments', wrap(async (req, res) => {
  const found = await payableContract(req);
  if (found.error) return res.status(found.status).json({ error: found.error });
  const c = found.c;
  const comp = computeContract(c.toObject());
  if (comp.status === 'cancelled') return res.status(400).json({ error: 'This contract is cancelled.' });
  const b = req.body || {};
  const kind = ['deposit', 'upgrade'].includes(b.kind) ? b.kind : 'installment';
  const amount = r2(b.amount);
  const today = todayStr();
  const date = DATE_RX.test(b.date || '') ? b.date : today;
  const receiptNo = String(b.receiptNo || '').trim().slice(0, 40);
  if (!(amount > 0)) return res.status(400).json({ error: 'Enter the amount paid.', field: 'amount' });
  if (date > today) return res.status(400).json({ error: "The payment date can't be in the future.", field: 'date' });
  // Not more than what's still owed on that part of the contract.
  const left = kind === 'deposit' ? r2((c.deposit || 0) - comp.depositCollected) : kind === 'upgrade' ? r2(comp.upgradeBalance) : r2(comp.installmentsBalance - comp.pendingInstallments); // pending ones are already promised
  if (left <= 0) return res.status(400).json({ error: { deposit: 'The deposit is already fully paid.', upgrade: 'Nothing is owed for an upgrade.' }[kind] || 'The installments are already fully paid.' });
  if (amount > left) return res.status(400).json({ error: `Only ${left} EGP is left to pay.`, field: 'amount' });
  // Installments get the next number of their payment year (1-2027, 2-2027...); a deposit keeps the typed one.
  // A manual receipt (paper, given by the collector instead of the system's) always keeps its typed number.
  const manual = !!b.manualReceipt;
  if (manual && !receiptNo) return res.status(400).json({ error: 'Type the number of the paper receipt.', field: 'receiptNo' });
  const autoNo = kind === 'installment' && !manual;
  // An installment payment that covers several installments is saved as one payment (and receipt) per installment;
  // a manual (paper) receipt stays one payment, since it has one paper number.
  const parts = kind !== 'installment' ? [{ amount, dues: null }]
    : autoNo ? splitByDues(comp, c, amount) : [{ amount, dues: duesPaid(comp, c, amount) }];
  const receipts = [];
  if (autoNo) for (let i = 0; i < parts.length; i++) receipts.push(await nextInstallmentReceipt(date.slice(0, 4)));
  else {
    const usedBy = await receiptUsedBy(receiptNo);
    if (usedBy) return res.status(409).json({ error: `Receipt ${receiptNo} was already recorded (${usedBy}).`, field: 'receiptNo' });
    receipts.push(receiptNo);
  }
  const method = await validPayMethod(b.method), note = String(b.note || '').trim().slice(0, 300) || undefined;
  const n = (c.payments || []).length;
  const updated = await Contract.findOneAndUpdate(
    { _id: c._id, $expr: { $eq: [{ $size: { $ifNull: ['$payments', []] } }, n] } }, // nobody added one meanwhile
    { $push: { payments: { $each: parts.map((x, i) => ({ kind, amount: x.amount, date, method, receiptNo: receipts[i] || undefined, pending: kind === 'installment' || undefined, manualReceipt: manual || undefined, note, recordedBy: req.user.username })) } }, $set: { updatedBy: req.user.username }, $inc: { __v: 1 } },
    { new: true }
  );
  if (!updated) {
    if (autoNo) for (const r of receipts.slice().reverse()) await giveBackInstallmentReceipt(r); // no gap in the numbers
    return res.status(409).json({ error: 'The contract changed meanwhile. Please try again.' });
  }
  for (let i = 0; i < parts.length; i++) await toSheet(req, updated.contractNo, updated.payments[n + i], parts[i].dues);
  notify({ contractNo: updated.contractNo }, 'payment', { id: updated.payments[updated.payments.length - 1]._id, amount, contractNo: updated.contractNo });
  res.status(201).json(contractReply(req, updated));
}));

// DELETE /api/contracts/:contractNo/payments/:paymentId - Admin only (to correct a mistake)
router.delete('/:contractNo/payments/:paymentId', need('deletePayments'), wrap(async (req, res) => {
  const c = await Contract.findOne({ contractNo: req.params.contractNo });
  const p = c && (c.payments || []).find((x) => String(x._id) === req.params.paymentId);
  if (!p) return res.status(404).json({ error: 'Payment not found.' });
  if (p.kind === 'extension') return res.status(400).json({ error: 'This is an extension fee: undo the extension instead.' });
  c.payments = c.payments.filter((x) => String(x._id) !== req.params.paymentId);
  await dropFromSheets([p._id]);
  await c.save();
  require('../lib/audit').audit(req, 'payment.remove', { target: c.contractNo, detail: `${p.kind || 'payment'} ${p.amount}${p.receiptNo ? ' receipt ' + p.receiptNo : ''} (${p.date || ''})` });
  res.json(contractReply(req, c));
}));

// POST /api/contracts/:contractNo/extend { newEnd, fee, date, method, receiptNo, note }
// Extends an ended (or ending) contract to a new end date, with the extension fee paid.
router.post('/:contractNo/extend', wrap(async (req, res) => {
  const found = await payableContract(req);
  if (found.error) return res.status(found.status).json({ error: found.error });
  const c = found.c;
  if (computeContract(c.toObject()).status === 'cancelled') return res.status(400).json({ error: 'This contract is cancelled.' });
  const b = req.body || {};
  const newEnd = String(b.newEnd || '');
  if (!DATE_RX.test(newEnd)) return res.status(400).json({ error: 'Choose the new end date.', field: 'newEnd' });
  if (c.endOfContract && newEnd <= c.endOfContract) return res.status(400).json({ error: 'The new end date must be after the current one.', field: 'newEnd' });
  const fee = r2(b.fee);
  if (fee < 0) return res.status(400).json({ error: 'Enter the extension fee.', field: 'fee' });
  // a free extension changes the contract without money: it takes edit-all-contracts access, not only "record payments"
  if (fee === 0 && !(req.perms.admin || req.perms.edit === 'all')) return res.status(403).json({ error: 'Enter the extension fee. A free extension needs access to edit all contracts.', field: 'fee' });
  const receiptNo = String(b.receiptNo || '').trim().slice(0, 40);
  const usedBy = await receiptUsedBy(receiptNo);
  if (usedBy) return res.status(409).json({ error: `Receipt ${receiptNo} was already recorded (${usedBy}).`, field: 'receiptNo' });
  const today = todayStr();
  const date = DATE_RX.test(b.date || '') && b.date <= today ? b.date : today;
  let paymentId;
  if (fee > 0) {
    c.payments = [...(c.payments || []), { kind: 'extension', amount: fee, date, method: await validPayMethod(b.method), receiptNo: receiptNo || undefined, note: `Extension to ${newEnd}`, recordedBy: req.user.username }];
    paymentId = c.payments[c.payments.length - 1]._id;
  }
  c.extensions = [...(c.extensions || []), { fromEnd: c.endOfContract, toEnd: newEnd, fee, paymentId, note: String(b.note || '').trim().slice(0, 300) || undefined, by: req.user.username }];
  c.endOfContract = newEnd;
  c.updatedBy = req.user.username;
  await c.save();
  if (paymentId) await toSheet(req, c.contractNo, c.payments.find((p) => String(p._id) === String(paymentId)));
  notify({ contractNo: c.contractNo }, 'extended', { id: c.contractNo + '-' + newEnd, contractNo: c.contractNo, until: newEnd });
  res.status(201).json(contractReply(req, c));
}));

// POST /api/contracts/:contractNo/upgrade { type: 'upgrade'|'downgrade', hotelsLevel, nights, yearsOfContract, newPrice,
//   paidNow, date, method, receiptNo, note }. Changes the contract's level and price; an upgrade's extra is owed
//   (part of it can be paid now, with a receipt), a downgrade's lower price is credited (lib/contractCalc.js).
router.post('/:contractNo/upgrade', wrap(async (req, res) => {
  // It changes the contract's price: recording payments is not enough, it takes edit-all-contracts access.
  if (!req.perms.admin && req.perms.edit !== 'all') return res.status(403).json({ error: 'Only staff who may edit every contract can upgrade or downgrade it.' });
  const found = await payableContract(req);
  if (found.error) return res.status(found.status).json({ error: found.error });
  const c = found.c;
  if (computeContract(c.toObject()).status === 'cancelled') return res.status(400).json({ error: 'This contract is cancelled.' });
  const b = req.body || {};
  const type = b.type === 'downgrade' ? 'downgrade' : b.type === 'upgrade' ? 'upgrade' : '';
  if (!type) return res.status(400).json({ error: 'Choose upgrade or downgrade.', field: 'type' });
  const oldPrice = r2(c.purchasePrice);
  if (!(oldPrice > 0)) return res.status(400).json({ error: 'This contract has no price on file. Set the price first (Edit).' });
  const whole = (v, min, max) => (v === undefined || v === null || v === '' ? null : Number.isInteger(Number(v)) && Number(v) >= min && Number(v) <= max ? Number(v) : NaN);
  const hotelsLevel = whole(b.hotelsLevel, 1, 5), nights = whole(b.nights, 0, 10000), years = whole(b.yearsOfContract, 1, 99);
  if (Number.isNaN(hotelsLevel)) return res.status(400).json({ error: 'Hotel level is 1 to 5 stars.', field: 'hotelsLevel' });
  if (Number.isNaN(nights)) return res.status(400).json({ error: 'Enter the number of nights.', field: 'nights' });
  if (Number.isNaN(years)) return res.status(400).json({ error: 'Enter the contract years.', field: 'yearsOfContract' });
  const usedNights = (c.nightsUsed || 0) + (c.websiteNights || 0);
  if (nights !== null && nights < usedNights) return res.status(400).json({ error: `The client already used ${usedNights} nights.`, field: 'nights' });
  const from = { hotelsLevel: c.hotelsLevel, nights: c.nights, yearsOfContract: c.yearsOfContract, endOfContract: c.endOfContract, purchasePrice: oldPrice };
  const to = { hotelsLevel: hotelsLevel ?? c.hotelsLevel, nights: nights ?? c.nights, yearsOfContract: years ?? c.yearsOfContract, endOfContract: c.endOfContract, purchasePrice: r2(b.newPrice) };
  if (to.hotelsLevel === from.hotelsLevel && to.nights === from.nights && to.yearsOfContract === from.yearsOfContract)
    return res.status(400).json({ error: 'Change the hotel level, nights or years.' });
  if (!(to.purchasePrice >= 0) || b.newPrice === undefined || b.newPrice === '') return res.status(400).json({ error: 'Enter the new contract price.', field: 'newPrice' });
  if (type === 'upgrade' && to.purchasePrice < oldPrice) return res.status(400).json({ error: `An upgrade can't lower the price (now ${oldPrice}).`, field: 'newPrice' });
  if (type === 'downgrade' && to.purchasePrice > oldPrice) return res.status(400).json({ error: `A downgrade can't raise the price (now ${oldPrice}).`, field: 'newPrice' });
  // More or fewer years move the end date by the same number of years.
  if (c.endOfContract && from.yearsOfContract && to.yearsOfContract !== from.yearsOfContract) {
    const { addMonths } = require('../lib/contractCalc');
    to.endOfContract = addMonths(c.endOfContract, 12 * (to.yearsOfContract - from.yearsOfContract));
  }
  const diff = r2(to.purchasePrice - oldPrice);
  const paidNow = type === 'upgrade' ? r2(b.paidNow) : 0;
  if (type === 'upgrade' && !(paidNow >= 0 && paidNow <= diff)) return res.status(400).json({ error: `Paid now can be 0 to ${diff}.`, field: 'paidNow' });
  const receiptNo = String(b.receiptNo || '').trim().slice(0, 40);
  if (paidNow > 0) {
    const usedBy = await receiptUsedBy(receiptNo);
    if (usedBy) return res.status(409).json({ error: `Receipt ${receiptNo} was already recorded (${usedBy}).`, field: 'receiptNo' });
  }
  const today = todayStr();
  const date = DATE_RX.test(b.date || '') && b.date <= today ? b.date : today;
  let paymentId;
  if (paidNow > 0) {
    c.payments = [...(c.payments || []), { kind: 'upgrade', amount: paidNow, date, method: await validPayMethod(b.method), receiptNo: receiptNo || undefined, recordedBy: req.user.username }];
    paymentId = c.payments[c.payments.length - 1]._id;
  }
  c.upgrades = [...(c.upgrades || []), { type, from, to, diff, paymentId, note: String(b.note || '').trim().slice(0, 300) || undefined, by: req.user.username }];
  Object.assign(c, { hotelsLevel: to.hotelsLevel, nights: to.nights, yearsOfContract: to.yearsOfContract, endOfContract: to.endOfContract, purchasePrice: to.purchasePrice, updatedBy: req.user.username });
  await c.save();
  if (paymentId) await toSheet(req, c.contractNo, c.payments.find((p) => String(p._id) === String(paymentId)));
  require('../lib/audit').audit(req, 'contract.' + type, { target: c.contractNo, detail: `${oldPrice} → ${to.purchasePrice}` });
  res.status(201).json(contractReply(req, c));
}));

// DELETE /api/contracts/:contractNo/upgrade - Admin: undo the last upgrade or downgrade (and what was paid with it).
router.delete('/:contractNo/upgrade', need('deletePayments'), wrap(async (req, res) => {
  const c = await Contract.findOne({ contractNo: req.params.contractNo });
  const last = c && (c.upgrades || [])[c.upgrades.length - 1];
  if (!last) return res.status(404).json({ error: 'No upgrade or downgrade to undo.' });
  c.upgrades = c.upgrades.slice(0, -1);
  if (last.paymentId) c.payments = (c.payments || []).filter((p) => String(p._id) !== String(last.paymentId));
  if (last.paymentId) await dropFromSheets([last.paymentId]);
  const f = last.from || {}, t = last.to || {};
  // The end date only moves back by the years this change added (an extension made after it stays).
  if (c.endOfContract && f.yearsOfContract && t.yearsOfContract && f.yearsOfContract !== t.yearsOfContract)
    c.endOfContract = require('../lib/contractCalc').addMonths(c.endOfContract, 12 * (f.yearsOfContract - t.yearsOfContract));
  Object.assign(c, { hotelsLevel: f.hotelsLevel, nights: f.nights, yearsOfContract: f.yearsOfContract, purchasePrice: f.purchasePrice });
  await c.save();
  require('../lib/audit').audit(req, 'contract.upgradeUndo', { target: c.contractNo });
  res.json(contractReply(req, c));
}));

// DELETE /api/contracts/:contractNo/extend - Admin: undo the last extension (and its fee).
router.delete('/:contractNo/extend', need('deletePayments'), wrap(async (req, res) => {
  const c = await Contract.findOne({ contractNo: req.params.contractNo });
  const last = c && (c.extensions || [])[c.extensions.length - 1];
  if (!last) return res.status(404).json({ error: 'No extension to undo.' });
  c.extensions = c.extensions.slice(0, -1);
  if (last.paymentId) c.payments = (c.payments || []).filter((p) => String(p._id) !== String(last.paymentId));
  if (last.paymentId) await dropFromSheets([last.paymentId]);
  c.endOfContract = last.fromEnd || undefined;
  await c.save();
  require('../lib/audit').audit(req, 'contract.extendUndo', { target: c.contractNo, detail: `${last.toEnd || ''} -> ${last.fromEnd || ''}, fee ${last.fee || 0}` });
  res.json(contractReply(req, c));
}));

/* ---------------- comments on a contract ---------------- */

// POST /api/contracts/:contractNo/comments { text }
router.post('/:contractNo/comments', wrap(async (req, res) => {
  const text = String((req.body && req.body.text) || '').trim().slice(0, 1000);
  if (!text) return res.status(400).json({ error: 'Write the comment.' });
  const c = await Contract.findOne({ contractNo: req.params.contractNo }).select('contractNo source createdBy').lean();
  if (!c || (!req.perms.read && !isOwnContract(req.user, c))) return res.status(404).json({ error: 'Contract not found.' });
  const updated = await Contract.findOneAndUpdate({ _id: c._id }, { $push: { comments: { text, by: req.user.username, byName: req.user.name } } }, { new: true }).select('comments').lean();
  res.status(201).json({ comments: updated.comments });
}));

// DELETE /api/contracts/:contractNo/comments/:id - the person who wrote it, or the Admin
router.delete('/:contractNo/comments/:id', wrap(async (req, res) => {
  const c = await Contract.findOne({ contractNo: req.params.contractNo }).select('comments').lean();
  const cm = c && (c.comments || []).find((x) => String(x._id) === req.params.id);
  if (!cm) return res.status(404).json({ error: 'Comment not found.' });
  if (!req.perms.admin && cm.by !== req.user.username) return res.status(403).json({ error: 'Only the person who wrote it (or the Admin) can remove a comment.' });
  const updated = await Contract.findOneAndUpdate({ _id: c._id }, { $pull: { comments: { _id: cm._id } } }, { new: true }).select('comments').lean();
  res.json({ comments: updated.comments || [] });
}));

// POST /api/contracts/:contractNo/block { reason }  /  DELETE .../block - Admin only.
// A blocked contract can't be booked on (old system's "MustBeBlocked").
router.post('/:contractNo/block', need('block'), wrap(async (req, res) => {
  const reason = String((req.body && req.body.reason) || '').trim().slice(0, 300);
  if (!reason) return res.status(400).json({ error: 'Write why the contract is blocked.', field: 'reason' });
  const c = await Contract.findOneAndUpdate({ contractNo: req.params.contractNo }, { $set: { blocked: { reason, by: req.user.username, at: new Date() } } }, { new: true }).lean();
  if (!c) return res.status(404).json({ error: 'Contract not found.' });
  res.json(contractReply(req, c));
}));
router.delete('/:contractNo/block', need('block'), wrap(async (req, res) => {
  const c = await Contract.findOneAndUpdate({ contractNo: req.params.contractNo }, { $unset: { blocked: 1 } }, { new: true }).lean();
  if (!c) return res.status(404).json({ error: 'Contract not found.' });
  res.json(contractReply(req, c));
}));

/* ---------------- cancelling a contract ("cancelContract" power) ---------------- */

// Trip bookings on the contract that haven't happened yet (cancelled together with the contract).
const openBookingsOf = (contractNo) => Reservation.find({ contractNo, status: { $in: ['pending', 'confirmed'] }, start: { $gte: todayStr() } }).sort({ start: 1 });
const isCancelled = (c) => computeContract(c.toObject ? c.toObject() : c).status === 'cancelled';
const moneyIn = (v) => (v === '' || v === null || v === undefined ? null : r2(v));

// GET /api/contracts/:contractNo/cancel-info → what cancelling would do: paid so far, open bookings.
router.get('/:contractNo/cancel-info', need('cancelContract'), wrap(async (req, res) => {
  const c = await Contract.findOne({ contractNo: req.params.contractNo }).lean();
  if (!c || (!req.perms.read && !isOwnContract(req.user, c))) return res.status(404).json({ error: 'Contract not found.' });
  const comp = computeContract(c);
  const bookings = await openBookingsOf(c.contractNo).select('destination start end seats status').lean();
  // only the sections this employee may see (cancelling needs what was paid; price and nights only if visible)
  const sections = visibleSections(req.perms, req.user, c);
  const seesNights = sections.includes('nights');
  res.json({
    totalPaid: comp.totalPaid, purchasePrice: sections.includes('payments') ? c.purchasePrice || 0 : null,
    nights: seesNights ? c.nights || 0 : null, nightsUsed: seesNights ? (c.nightsUsed || 0) + (c.websiteNights || 0) : null, nightsBalance: seesNights ? comp.nightsBalance : null,
    bookings: bookings.map((b) => ({ _id: b._id, destination: b.destination, start: b.start, end: b.end, seats: b.seats, status: b.status }))
  });
}));

// POST /api/contracts/:contractNo/cancel { reason, date, fees, usedNightsCost, refunded }
// Paid = everything received on the contract. Refund (if left empty) = paid - fees - used nights cost.
// Open trip bookings on the contract are cancelled too (seats and nights given back).
router.post('/:contractNo/cancel', need('cancelContract'), wrap(async (req, res) => {
  const c = await Contract.findOne({ contractNo: req.params.contractNo }).lean();
  if (!c || (!req.perms.read && !isOwnContract(req.user, c))) return res.status(404).json({ error: 'Contract not found.' });
  if (c.gift) return res.status(400).json({ error: 'A gift guest is not a contract.' });
  if (isCancelled(c)) return res.status(400).json({ error: 'This contract is already cancelled.' });
  const b = req.body || {};
  const reason = String(b.reason || '').trim().slice(0, 500);
  if (!reason) return res.status(400).json({ error: 'Write why the contract is cancelled.', field: 'reason' });
  const today = todayStr();
  const date = DATE_RX.test(b.date || '') ? b.date : today;
  if (date > today) return res.status(400).json({ error: "The cancellation date can't be in the future.", field: 'date' });
  const totalPaid = r2(computeContract(c).totalPaid);
  const fees = moneyIn(b.fees) || 0, usedNightsCost = moneyIn(b.usedNightsCost) || 0;
  if (fees < 0 || !isFinite(fees)) return res.status(400).json({ error: 'Check the cancellation fees.', field: 'fees' });
  if (usedNightsCost < 0 || !isFinite(usedNightsCost)) return res.status(400).json({ error: 'Check the used nights cost.', field: 'usedNightsCost' });
  let refunded = moneyIn(b.refunded);
  if (refunded === null) refunded = Math.max(0, r2(totalPaid - fees - usedNightsCost));
  if (!(refunded >= 0) || !isFinite(refunded)) return res.status(400).json({ error: 'Check the refunded amount.', field: 'refunded' });
  if (refunded > totalPaid) return res.status(400).json({ error: `The refund can't be more than what was paid (${totalPaid} EGP).`, field: 'refunded' });

  // The refund in equal parts, the first on firstDate, then every N months (the last part takes the rounding).
  const parts = b.parts === undefined || b.parts === '' ? 1 : Number(b.parts);
  const every = b.everyMonths === undefined || b.everyMonths === '' ? 1 : Number(b.everyMonths);
  if (!Number.isInteger(parts) || parts < 1 || parts > 60) return res.status(400).json({ error: 'The refund can be paid in 1 to 60 parts.', field: 'parts' });
  if (!Number.isInteger(every) || every < 1 || every > 12) return res.status(400).json({ error: 'Choose 1 to 12 months between parts.', field: 'everyMonths' });
  if (b.firstDate && !isDay(b.firstDate)) return res.status(400).json({ error: 'Enter the first refund date as a date.', field: 'firstDate' });
  const firstDate = b.firstDate || date;
  if (firstDate < date) return res.status(400).json({ error: 'The first refund date is before the cancellation date.', field: 'firstDate' });
  let refundPlan;
  if (refunded > 0) {
    const { addMonths } = require('../lib/contractCalc');
    const each = Math.floor((refunded / parts) * 100) / 100;
    if (each < 1) return res.status(400).json({ error: 'Too many refund parts for this amount: each part must be at least 1 EGP.', field: 'parts' });
    refundPlan = Array.from({ length: parts }, (_, i) => ({ no: i + 1, date: addMonths(firstDate, i * every), amount: i < parts - 1 ? each : r2(refunded - each * (parts - 1)) }));
  }
  // Mark it cancelled first, so no new booking slips in meanwhile.
  const cancellation = { reason, totalPaid, fees, usedNightsCost, refunded, refundPlan, date, by: req.user.username, at: new Date() };
  const updated = await Contract.findOneAndUpdate({ _id: c._id, 'flags.CXL': { $ne: true }, 'cancellation.totalPaid': { $exists: false } },
    { $set: { cancellation, 'flags.CXL': true, updatedBy: req.user.username } }, { new: true }).lean();
  if (!updated) return res.status(409).json({ error: 'The contract changed meanwhile. Please try again.' });

  const { cancelBooking } = require('../lib/bookingCore');
  const open = await openBookingsOf(c.contractNo);
  for (const r of open) {
    r.declineReason = 'تم إلغاء العقد — The contract was cancelled';
    await cancelBooking(r, req.user.username, 'Contract cancelled');
  }
  const final = open.length
    ? await Contract.findOneAndUpdate({ _id: c._id }, { $set: { 'cancellation.bookingsCancelled': open.length } }, { new: true }).lean()
    : updated;
  notify({ contractNo: c.contractNo }, 'contractCancelled', { id: c.contractNo, contractNo: c.contractNo });
  require('../lib/audit').audit(req, 'contract.cancel', { target: c.contractNo, detail: `paid ${totalPaid}, fees ${fees}, used nights ${usedNightsCost}, refund ${refunded}${refundPlan ? ' in ' + refundPlan.length + ' part(s)' : ''}, ${open.length} booking(s) cancelled` });
  res.json(contractReply(req, final));
}));

// Same reach as payments: all contracts with "read", otherwise only the employee's own.
async function reachable(req) {
  const c = await Contract.findOne({ contractNo: req.params.contractNo }, { source: 1, createdBy: 1 }).lean();
  return !!c && (req.perms.read || isOwnContract(req.user, c));
}

// POST /api/contracts/:contractNo/refund/:no/paid { date, method } → one refund part was paid out to the client.
router.post('/:contractNo/refund/:no/paid', need('cancelContract'), wrap(async (req, res) => {
  const no = Number(req.params.no), b = req.body || {};
  if (!(await reachable(req))) return res.status(404).json({ error: 'Contract not found.' });
  const today = todayStr();
  if (b.date && !isDay(b.date)) return res.status(400).json({ error: 'Enter the date it was paid.', field: 'date' });
  const date = b.date || today;
  if (date > today) return res.status(400).json({ error: "The date paid can't be in the future.", field: 'date' });
  const set = { 'cancellation.refundPlan.$[p].paidDate': date, 'cancellation.refundPlan.$[p].paidMethod': await validPayMethod(b.method),
    'cancellation.refundPlan.$[p].paidBy': req.user.username, 'cancellation.refundPlan.$[p].paidAt': new Date(), updatedBy: req.user.username };
  const c = await Contract.findOneAndUpdate({ contractNo: req.params.contractNo, 'cancellation.refundPlan': { $elemMatch: { no, paidDate: { $exists: false } } } },
    { $set: set }, { new: true, arrayFilters: [{ 'p.no': no }] }).lean();
  if (!c) return res.status(409).json({ error: 'This refund part is not found or was already paid.' });
  require('../lib/audit').audit(req, 'contract.refundPaid', { target: c.contractNo, detail: `part ${no}` });
  res.json(contractReply(req, c));
}));

// DELETE /api/contracts/:contractNo/refund/:no/paid - undo a part marked paid by mistake ("deletePayments" power).
router.delete('/:contractNo/refund/:no/paid', need('deletePayments'), wrap(async (req, res) => {
  const no = Number(req.params.no);
  if (!(await reachable(req))) return res.status(404).json({ error: 'Contract not found.' });
  const unset = Object.fromEntries(['paidDate', 'paidMethod', 'paidBy', 'paidAt'].map((k) => [`cancellation.refundPlan.$[p].${k}`, 1]));
  const c = await Contract.findOneAndUpdate({ contractNo: req.params.contractNo, 'cancellation.refundPlan': { $elemMatch: { no, paidDate: { $exists: true } } } },
    { $unset: unset }, { new: true, arrayFilters: [{ 'p.no': no }] }).lean();
  if (!c) return res.status(404).json({ error: 'This refund part is not marked as paid.' });
  require('../lib/audit').audit(req, 'contract.refundUnpaid', { target: c.contractNo, detail: `part ${no}` });
  res.json(contractReply(req, c));
}));

// DELETE /api/contracts/:contractNo/cancel - Admin: undo a cancellation (trip bookings are not brought back).
router.delete('/:contractNo/cancel', wrap(async (req, res) => {
  if (!req.perms.admin) return res.status(403).json({ error: 'Only the Admin can undo a cancellation.' });
  const was = await Contract.findOneAndUpdate({ contractNo: req.params.contractNo }, { $unset: { cancellation: 1 }, $set: { 'flags.CXL': false, updatedBy: req.user.username } }, { new: false }).lean();
  if (!was) return res.status(404).json({ error: 'Contract not found.' });
  const k = was.cancellation || {};
  require('../lib/audit').audit(req, 'contract.cancelUndo', { target: was.contractNo, detail: `refund was ${k.refunded ?? 0}, ${(k.refundPlan || []).filter((p) => p.paidDate).length} part(s) already paid out` });
  res.json(contractReply(req, await Contract.findById(was._id).lean()));
}));

// POST /api/contracts/:contractNo/archive  /  DELETE .../archive - Admin only.
// Archived contracts are kept but hidden from the list unless searched for (old system's PrepairToArchive).
router.post('/:contractNo/archive', need('block'), wrap(async (req, res) => {
  const c = await Contract.findOneAndUpdate({ contractNo: req.params.contractNo }, { $set: { archived: { by: req.user.username, at: new Date() } } }, { new: true }).lean();
  if (!c) return res.status(404).json({ error: 'Contract not found.' });
  res.json(contractReply(req, c));
}));
router.delete('/:contractNo/archive', need('block'), wrap(async (req, res) => {
  const c = await Contract.findOneAndUpdate({ contractNo: req.params.contractNo }, { $unset: { archived: 1 } }, { new: true }).lean();
  if (!c) return res.status(404).json({ error: 'Contract not found.' });
  res.json(contractReply(req, c));
}));

// POST /api/contracts/:contractNo/link  { username }  (empty/null username = unlink)
/* Admin: logins for ALL clients at once, with an Excel list of usernames and temporary passwords.
   It runs in the background (about a minute); the file can be downloaded for one hour, then it's gone
   (passwords are stored scrambled, so the list can't be made again — only new passwords). */
const loginJobs = new Map(); // id → { by, total, done, finished, error, file, created, reset, at }
// GET /api/contracts/logins/guessable → { checking, count }: unused logins still on the old "@ + contract number" password
router.get('/logins/guessable', requireRole('admin'), (req, res) => {
  const { guessable } = require('../lib/clientLogin');
  res.json({ checking: guessable.checking || !guessable.at, count: guessable.usernames.length });
});
// POST /api/contracts/logins/bulk { resetUnused, contractNos? } → { jobId }
//   { guessable: true }: new passwords only for the unused logins still on the old password (checked again now)
router.post('/logins/bulk', requireRole('admin'), wrap(async (req, res) => {
  if ([...loginJobs.values()].some((j) => !j.finished)) return res.status(409).json({ error: 'Logins are already being created. Wait for it to finish.' });
  const id = require('crypto').randomBytes(12).toString('hex');
  const job = { by: req.user.username, total: 0, done: 0, finished: false, at: Date.now() };
  loginJobs.set(id, job);
  const { bulkCreate, bulkExcel, resetGuessable, checkGuessable } = require('../lib/clientLogin');
  const onlyGuessable = !!(req.body && req.body.guessable);
  const nos = Array.isArray(req.body && req.body.contractNos) ? req.body.contractNos.map(String) : undefined;
  // guessable: exactly the accounts found on the old password, reset by username (checked again now; no contracts relinked)
  (onlyGuessable ? resetGuessable().then((r) => ({ ...r, created: 0 }), (e) => { checkGuessable().catch(() => {}); throw e; })
    : bulkCreate({ resetUnused: !!(req.body && req.body.resetUnused), contractNos: nos, onProgress: (d, t) => { job.done = d; job.total = t; } })
      .finally(() => { checkGuessable().catch(() => {}); })) // the Admin's notice shows the new count (not waited for)
    .then((out) => {
      job.file = bulkExcel(out.rows); job.created = out.created; job.reset = out.reset; job.accounts = out.rows.length;
      console.log(`[login] @${job.by} created ${out.created} client logins (${out.reset} new passwords)`); // no names or passwords in logs
      require('../lib/audit').audit(req, 'client.loginsBulk', { by: job.by, detail: `${out.created} created, ${out.reset} new passwords` });
    })
    .catch((err) => { job.error = err.message; console.error('[login] bulk failed:', err.message); })
    .finally(() => { job.finished = true; setTimeout(() => loginJobs.delete(id), 60 * 60 * 1000); });
  res.status(202).json({ jobId: id });
}));
// GET /api/contracts/logins/bulk/:id → progress
router.get('/logins/bulk/:id', requireRole('admin'), (req, res) => {
  const j = loginJobs.get(req.params.id);
  if (!j) return res.status(404).json({ error: 'Not found (files are kept for one hour).' });
  res.json({ total: j.total, done: j.done, finished: j.finished, error: j.error, created: j.created, reset: j.reset, accounts: j.accounts, ready: !!j.file });
});
// GET /api/contracts/logins/bulk/:id/file → the Excel list
router.get('/logins/bulk/:id/file', requireRole('admin'), (req, res) => {
  const j = loginJobs.get(req.params.id);
  if (!j || !j.file) return res.status(404).json({ error: 'The file is no longer available (kept for one hour). Make new passwords to get a new list.' });
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename="client-logins-${new Date().toLocaleDateString('en-CA')}.xlsx"`);
  require('../lib/audit').audit(req, 'client.loginsFile', { detail: 'downloaded the list of temporary passwords' });
  res.send(j.file);
});

// POST /api/contracts/:contractNo/create-login - make the client's login (username = contract number,
// random temporary password shown once). POST .../reset-login - a new temporary password.
router.post('/:contractNo/create-login', need('logins'), wrap(async (req, res) => {
  const out = await require('../lib/clientLogin').createLogin(req.params.contractNo, req.user.username);
  res.status(out.status).json(out.body);
}));
router.post('/:contractNo/reset-login', need('logins'), wrap(async (req, res) => {
  const out = await require('../lib/clientLogin').resetLogin(req.params.contractNo, req.user.username);
  res.status(out.status).json(out.body);
}));

router.post('/:contractNo/link', need('link'), wrap(async (req, res) => {
  const username = (req.body && req.body.username ? String(req.body.username) : '').trim().toLowerCase();
  if (username) {
    const user = await User.findOne({ username, role: 'client' });
    if (!user) return res.status(404).json({ error: 'Client account not found.' });
  }
  const update = username ? { $set: { username } } : { $unset: { username: 1 } };
  const before = await Contract.findOneAndUpdate({ contractNo: req.params.contractNo }, update).select('username').lean();
  if (!before) return res.status(404).json({ error: 'Contract not found.' });
  const c = await Contract.findOne({ _id: before._id }).lean();
  // The account gets the contract's bookings and traveller papers: always on the security log.
  if ((before.username || '') !== username) require('../lib/audit').audit(req, username ? 'contract.link' : 'contract.unlink', { target: c.contractNo, detail: '@' + (username || before.username || '') });
  if (username) notify({ username }, 'linked', { id: c.contractNo, contractNo: c.contractNo });
  res.json(contractReply(req, c));
}));

// Phone notifications to the client (never hold up or break the answer).
const notify = (...a) => { require('../lib/push').notifyClient(...a); };

module.exports = router;
