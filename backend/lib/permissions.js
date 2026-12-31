// Employee access: what each employee may read, add and edit, and which powers they have.
// The Admin always has full access; every employee's access is set one by one by the Admin.


// Parts of a contract that can be shown or hidden per department.
// Contract number, Ref, client name and status are always visible to anyone who can read.
const SECTIONS = ['client', 'idNumber', 'contract', 'payments', 'nights', 'team', 'cancellation', 'notes', 'account'];

// Fields removed from a contract (staff view) when its section is hidden.
const SECTION_FIELDS = {
  client: ['client.spouseName', 'client.job', 'client.nationality', 'client.address', 'client.area', 'client.email', 'client.phones'],
  idNumber: ['client.idType', 'client.idNumber'],
  contract: ['contractDate', 'reportNo', 'reportDate', 'clientType', 'hotelsLevel', 'pax', 'giftsAllowed', 'yearsOfContract', 'endOfContract', 'delivery'],
  payments: ['purchaseType', 'purchasePrice', 'deposit', 'depositCollected', 'installmentPlan', 'installmentEveryMonths',
    'firstDueDate', 'installmentsCollected', 'installmentsPaidCount', 'discounts', 'nextDue',
    'computed.totalInstallments', 'computed.installmentsCount', 'computed.installmentsBalance', 'computed.totalPaid',
    'computed.paidPercent', 'computed.lastDueDate', 'computed.nextDue', 'computed.overdueCount', 'computed.overdueAmount', 'computed.schedule',
    'computed.depositCollected', 'computed.installmentsCollected', 'computed.installmentsPaidCount', 'computed.webPaid', 'payments', 'extensions', 'upgrades',
    'computed.upgradeBalance', 'computed.pendingInstallments', 'computed.downgradeCredit', 'computed.refundDue', 'computed.priceChange'],
  nights: ['nights', 'umrahCount', 'nightsUsed', 'reservedNights', 'umrahFees', 'lastTrip', 'lastUse', 'umrahStatus', 'hajj', 'hajjType', 'websiteNights', 'computed.nightsBalance', 'computed.nightsUsedUp'],
  team: ['office', 'officeRef', 'csOffice', 'team', 'accountOwner', 'sentToAlex', 'isActive', 'flags'],
  cancellation: ['cancellation'],
  notes: ['remarks', 'sheetNotes'],
  account: ['username', 'linkedAccount', 'suggestedAccounts']
};

// Excel export columns, by section. Ref, ContractNo, ClientName and Status are always included.
const EXPORT_COLUMNS = {
  client: ['WifeName', 'Job', 'Nationality', 'Address', 'Area', 'E_Mail', 'Phone1', 'Phone2', 'Phone3'],
  idNumber: ['IDType', 'IDNumber'],
  contract: ['ContractDate', 'ReportNo', 'ReportDate', 'ClientType', 'HotelsLevel', 'Pax', 'YearsOfContract', 'EndOfContract', 'ContractDelivery', 'ContractDeliveryDate'],
  payments: ['KindOfPurchase', 'Every', 'PurchasePrice', 'Deposit', 'DepositPartsCollected_Total', 'TotalInstallments', 'Discounts',
    'NoOfCollected', 'CollectedInstallments', 'Balance', 'TotalPayments', 'FirstDueDate', 'NextCheckAmount', 'NextDueDate',
    ...Array.from({ length: 10 }, (_, i) => ['NPs' + (i + 1), 'Amount' + (i + 1)]).flat()],
  nights: ['Nights', 'Omras_FromSoldNights', 'UsedNights', 'BalanceNights', 'ReservedNights', 'TotalOmrasFees', 'TotalOmrasPaidFees',
    'LastTripNo', 'LastTripDate', 'LastUse', 'OmraStatus', 'UsedHajj', 'BalanceHajj'],
  team: ['OfficeRef', 'Office', 'CSOffice', 'CollectionSV', 'Collector', 'Sales', 'CurrentAccount', 'SentToAlx', 'Active', 'UC', 'Full', 'PC', 'CXL'],
  cancellation: ['TotalPaidManualToCancel', 'CancelationFees', 'RefundedAmount', 'UsedNightsCost_Cancelation'],
  notes: ['Remarks', 'CancelationReason'],
  account: ['LinkedAccount']
};

/** Remove the columns of hidden sections from one export row. */
function redactExportRow(row, sections) {
  const out = { ...row };
  Object.entries(EXPORT_COLUMNS).forEach(([s, cols]) => { if (!sections.includes(s)) cols.forEach((c) => delete out[c]); });
  return out;
}

// Fields of a contracts-table row, by section.
const ROW_FIELDS = {
  client: ['phone'],
  contract: ['contractDate', 'endOfContract'],
  payments: ['purchaseType', 'purchasePrice', 'totalPaid', 'paidPercent', 'balance', 'nextDue', 'overdueCount'],
  nights: ['nightsBalance', 'umrahStatus'],
  team: ['office', 'collector'],
  account: ['username']
};

// Powers the Admin can give each employee (all off unless given).
//  Contracts:  import, export, link (to client accounts), summary (money totals),
//              installments (record deposit/installment payments and contract extensions),
//              collector (not a power: this employee is a collector and shows in the Collector list on contracts),
//              assignCollector (collection supervisor: chooses the collector of contracts, one by one or many at once)
//  Bookings:   reserve (book trips for clients), discount (ask for discounts), payment (record payments),
//              bookings (see every booking and cancel bookings)
//  Other:      reports, hajj (Hajj applications), schedule (manage trips), clients (client accounts),
//              tripUpdates (tour guides: trip follow-up — statuses and messages to everyone on a trip),
//              chat (answer client conversations), inbox (contact-form messages)
//  Jobs that used to be Admin-only, now given per employee:
//              approve (approve/decline client self-bookings),
//              bookingAlerts (a pop-up + counter when a client asks for a seat; sees the waiting list), logins (create client logins / new passwords),
//              block (block/unblock and archive contracts), cancelContract (cancel a contract + its refund),
//              approveDiscount (decide discount requests),
//              prices (extras prices + shared-room size), offers (website offers), hajjSeasons (Hajj seasons + draw),
//              deletePayments (remove recorded payments, undo extensions), backups (make/download backups),
//              editSheets (see every collection sheet and remove a payment from one: it leaves the contract too)
const EXTRAS = ['import', 'export', 'link', 'summary', 'installments', 'collector', 'assignCollector', 'reserve', 'discount', 'payment', 'bookings',
  'reports', 'hajj', 'schedule', 'tripUpdates', 'clients', 'chat', 'inbox',
  'approve', 'bookingAlerts', 'logins', 'block', 'cancelContract', 'approveDiscount', 'prices', 'offers', 'hajjSeasons', 'deletePayments', 'backups', 'editSheets'];

const NONE = { read: false, add: false, edit: 'none', sections: [] };
EXTRAS.forEach((k) => { NONE[k] = false; });
const FULL = { read: true, add: true, edit: 'all', sections: [...SECTIONS] };
EXTRAS.forEach((k) => { FULL[k] = true; });

// The old departments' access, used only once to move accounts from the old system
// (routes/staff.js migrateOldRoles). New employees start with nothing; the Admin ticks their access.
const PRESETS = {
  support: { ...NONE, read: true, sections: [...SECTIONS], reserve: true, discount: true, hajj: true, chat: true },
  accounting: { ...NONE, read: true, sections: ['client', 'contract', 'payments'], payment: true, installments: true, reports: true },
  collection: { ...NONE, read: true, sections: ['client', 'contract', 'payments'], installments: true },
  hr: { ...NONE, read: true, add: true, edit: 'own', sections: [...SECTIONS] },
  sales: { ...NONE, read: true, add: true, edit: 'own', sections: ['client', 'contract'] },
  manager: { ...NONE, read: true, sections: [...SECTIONS], summary: true, reports: true, reserve: true, bookings: true, schedule: true, clients: true, chat: true, inbox: true }
};

/** Clean up whatever the Admin sent so the stored rules always make sense. */
function normalize(p) {
  p = p || {};
  const edit = ['none', 'own', 'all'].includes(p.edit) ? p.edit : 'none';
  const sections = Array.isArray(p.sections) ? SECTIONS.filter((s) => p.sections.includes(s)) : [];
  const out = { read: !!p.read, add: !!p.add, edit, sections };
  EXTRAS.forEach((k) => { out[k] = !!p[k]; });
  // Saved before these powers existed: keep what they could already do.
  if (p.approve === undefined) out.approve = !!p.reserve; // approving client bookings came with booking trips
  if (p.logins === undefined) out.logins = !!p.link;      // creating client logins came with linking accounts
  if (p.bookingAlerts === undefined) out.bookingAlerts = out.approve; // those who approved already saw the counter
  // Editing any contract means seeing all of it.
  if (edit === 'all') { out.read = true; out.sections = [...SECTIONS]; }
  // Linking happens in the "Linked website account" section, so it needs to see it.
  if (out.link || out.logins) { out.read = true; if (!out.sections.includes('account')) out.sections.push('account'); }
  if (out.block || out.deletePayments) out.read = true;
  // The collector is in the Team & office section.
  if (out.assignCollector) { out.read = true; if (!out.sections.includes('team')) out.sections.push('team'); }
  // Cancelling fills in the cancellation section (paid, fees, refund).
  if (out.cancelContract) { out.read = true; if (!out.sections.includes('cancellation')) out.sections.push('cancellation'); }
  // These all work from contracts, so they need to find (read) contracts.
  if (out.export || out.reserve || out.discount || out.payment || out.reports) out.read = true;
  // Recording contract payments needs to see the contract and its money.
  if (out.installments) { out.read = true; if (!out.sections.includes('payments')) out.sections.push('payments'); }
  return out;
}

// { username: access }; cleared whenever the Admin saves, re-read at least every 15 seconds.
let cache = null;
let cacheTime = 0;
const CACHE_MS = 15000;

async function loadAll() {
  if (cache && Date.now() - cacheTime < CACHE_MS) return cache;
  const StaffAccess = require('../models/StaffAccess');
  const docs = await StaffAccess.find().lean();
  cache = Object.fromEntries(docs.map((d) => [d.username, normalize(d.access)]));
  cacheTime = Date.now();
  return cache;
}

/** One employee's access: exactly what the Admin saved for them (nothing until then). */
async function accessFor(username) {
  const all = await loadAll();
  return all[String(username || '').toLowerCase()] || { ...NONE };
}

/** Permissions for a logged-in user (from the JWT). Any non-client, non-admin account is an employee. */
async function contractPermsFor(user) {
  if (!user) return { ...NONE };
  if (user.role === 'admin') return { ...FULL, admin: true };
  if (user.role === 'client') return { ...NONE };
  return accessFor(user.username);
}

async function saveAccess(username, perms, adminUsername) {
  const StaffAccess = require('../models/StaffAccess');
  const access = normalize(perms);
  await StaffAccess.findOneAndUpdate({ username: String(username).toLowerCase() }, { access, updatedBy: adminUsername }, { upsert: true });
  cache = null;
  return access;
}

async function removeAccess(username) {
  const StaffAccess = require('../models/StaffAccess');
  await StaffAccess.deleteOne({ username: String(username).toLowerCase() });
  cache = null;
}

/** Route guard: the Admin, or an employee with any of these powers. */
function requirePower(...powers) {
  return async (req, res, next) => {
    try {
      const p = await contractPermsFor(req.user);
      if (p.admin || powers.some((k) => p[k])) { req.perms = p; return next(); }
      res.status(403).json({ error: 'You do not have permission to do this.' });
    } catch (e) { next(e); }
  };
}

/** Is this the employee who typed this contract in on the website? */
const isOwnContract = (user, c) => !!(user && c && c.source === 'manual' && c.createdBy === user.username);

/** Sections this user may see on this contract. People always see contracts they added in full. */
function visibleSections(perms, user, c) {
  if (perms.admin || isOwnContract(user, c)) return [...SECTIONS];
  return perms.read ? perms.sections : [];
}

function deletePath(obj, path) {
  const keys = path.split('.');
  let o = obj;
  for (let i = 0; i < keys.length - 1; i++) { o = o && o[keys[i]]; if (!o) return; }
  if (o) delete o[keys[keys.length - 1]];
}

/** Remove hidden sections from a contract (staff view, plain object). */
function redactContract(view, sections) {
  const out = JSON.parse(JSON.stringify(view));
  SECTIONS.filter((s) => !sections.includes(s)).forEach((s) => SECTION_FIELDS[s].forEach((p) => deletePath(out, p)));
  // The phone / ID fingerprints are only for the server's own lookups: equal ones would tell staff which
  // contracts share a hidden phone or ID number, so no staff view carries them.
  deletePath(out, 'client.phonesFp'); deletePath(out, 'client.idFp');
  // The raw sheet row has every column (ID number, phones, money...), so only those who
  // may see every section get it.
  if (!SECTIONS.every((s) => sections.includes(s))) delete out.sheet;
  // An upgrade's before/after carries contract and nights fields: hide those the person may not see.
  const hide = [...(sections.includes('contract') ? [] : ['hotelsLevel', 'yearsOfContract', 'endOfContract']), ...(sections.includes('nights') ? [] : ['nights'])];
  (out.upgrades || []).forEach((u) => ['from', 'to'].forEach((k) => hide.forEach((f) => { if (u[k]) delete u[k][f]; })));
  // An extension (and its fee's note, "Extension to <date>") carries the contract's end dates
  if (!sections.includes('contract')) {
    (out.extensions || []).forEach((e) => { delete e.fromEnd; delete e.toEnd; });
    (out.payments || []).forEach((p) => { if (p.kind === 'extension' && /^Extension to /.test(p.note || '')) p.note = 'Extension'; });
  }
  return out;
}

/** Remove hidden sections from a contracts-table row. */
function redactRow(row, sections) {
  const out = { ...row };
  Object.entries(ROW_FIELDS).forEach(([s, fields]) => { if (!sections.includes(s)) fields.forEach((f) => delete out[f]); });
  return out;
}

module.exports = {
  SECTIONS, EXTRAS, PRESETS, normalize, loadAll, accessFor, contractPermsFor, saveAccess, removeAccess, requirePower,
  isOwnContract, visibleSections, redactContract, redactRow, redactExportRow
};
