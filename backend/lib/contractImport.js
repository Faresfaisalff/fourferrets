// Excel (.xlsx / .xls / .csv) → Contract documents.
// Used by both POST /api/contracts/import and `npm run import:contracts`.
//
// Privacy: never log whole rows. Warnings and reports only carry the Excel row
// number, the contract number and the column name, never names, phones or IDs.

const XLSX = require('xlsx');
const Contract = require('../models/Contract');
const { planTotals, normalizePhone, isValidPhone } = require('./contractCalc');

/* ---------------- reading ---------------- */

// A file can claim a huge size while holding almost nothing: read at most 50,000 rows and 300 columns,
// so one upload can't freeze the server.
// An .xlsx is a ZIP: before opening it, its own list of contents says how big it unpacks. A small file that would
// unpack to more than 150 MB (or has a huge number of parts) is refused, so it can't freeze the server.
// The sizes the file states are not trusted: each part is really unpacked here (with a cap), the way the Excel
// reader would, so a file that lies about its sizes or its list is refused too.
const UNZIP_MAX = 150 * 1024 * 1024;
/** Does this extra-data block hold a ZIP64 record (id 1), or not end where it says? */
function hasZip64(buf, s, len) {
  if (s + len > buf.length) return true;
  let p = s;
  while (p < s + len) {
    if (p + 4 > s + len) return true; // a record header cut short
    if (buf.readUInt16LE(p) === 1) return true;
    p += 4 + buf.readUInt16LE(p + 2);
  }
  return p !== s + len; // the last record runs past the block
}
function zipTooBig(buf) {
  if (buf.length < 2 || buf[0] !== 0x50 || buf[1] !== 0x4b) return false; // not a ZIP (.xls, .csv)
  if (buf.length < 22 || buf.readUInt32LE(0) !== 0x04034b50) return true; // "PK" but not a real ZIP start
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) return true; // a ZIP without its list: not a real workbook
  const count = buf.readUInt16LE(eocd + 10);
  if (count > 1000 || count !== buf.readUInt16LE(eocd + 8)) return true; // the reader uses one count, this check the other
  const zlib = require('zlib');
  let at = buf.readUInt32LE(eocd + 16), total = 0;
  for (let n = 0; n < count; n++) {
    if (at + 46 > buf.length || buf.readUInt32LE(at) !== 0x02014b50) return true;
    const method = buf.readUInt16LE(at + 10), csize = buf.readUInt32LE(at + 20), usz = buf.readUInt32LE(at + 24), local = buf.readUInt32LE(at + 42);
    if (local + 30 > buf.length || buf.readUInt32LE(local) !== 0x04034b50) return true;
    // The list and the part's own header must agree (the reader may use either): the same packing, the same sizes
    // (or none in the header, when the format says they come after the data), and no ZIP64 sizes at all (Excel
    // never needs them for a file this small).
    const flags = buf.readUInt16LE(local + 6), later = (flags & 8) !== 0;
    const same = (a, b) => a === b || (later && b === 0);
    if (buf.readUInt16LE(local + 8) !== method || !same(csize, buf.readUInt32LE(local + 18)) || !same(usz, buf.readUInt32LE(local + 22))) return true;
    if ([csize, usz, local].includes(0xffffffff)) return true;
    const cName = buf.readUInt16LE(at + 28), cExtra = buf.readUInt16LE(at + 30), lName = buf.readUInt16LE(local + 26), lExtra = buf.readUInt16LE(local + 28);
    if (hasZip64(buf, at + 46 + cName, cExtra) || hasZip64(buf, local + 30 + lName, lExtra)) return true;
    const start = local + 30 + lName + lExtra;
    if (start > buf.length) return true;
    // the size it states counts (the reader may set that much memory aside), and it must really unpack to that size
    if ((total += usz) > UNZIP_MAX) return true;
    if (method === 0) { if (csize !== usz || start + csize > buf.length) return true; }
    else if (method === 8) {
      let real;
      try { real = zlib.inflateRawSync(buf.subarray(start), { maxOutputLength: usz + 1 }).length; } catch (e) { return true; }
      if (real !== usz) return true;
    } else return true; // a packing Excel never uses
    at += 46 + buf.readUInt16LE(at + 28) + buf.readUInt16LE(at + 30) + buf.readUInt16LE(at + 32);
  }
  return false;
}

const CELL_MAX = 10000, TEXT_MAX = 50 * 1000 * 1000;
// The file is opened once per import (it was read three times).
const opened = new WeakMap();
function firstSheet(buffer) {
  if (opened.has(buffer)) return opened.get(buffer);
  if (zipTooBig(buffer)) throw new Error('The file is too big when opened. Save it again in Excel, or split it.');
  const wb = XLSX.read(buffer, { type: 'buffer', cellDates: false, sheetRows: 50001 });
  const sheet = wb.Sheets[wb.SheetNames[0]];
  if (!sheet) throw new Error('The file has no sheets.');
  if (sheet['!ref'] && XLSX.utils.decode_range(sheet['!ref']).e.c >= 300) throw new Error('The file has too many columns (300 at most).');
  // Text is counted per cell (one shared text used by every cell would be copied for each), with a cap per cell
  // and for the whole file, so a small file can't fill the server's memory.
  let text = 0;
  for (const k of Object.keys(sheet)) {
    if (k[0] === '!') continue;
    const c = sheet[k] || {};
    const len = Math.max(typeof c.v === 'string' ? c.v.length : 0, typeof c.w === 'string' ? c.w.length : 0);
    if (len > CELL_MAX) throw new Error(`A cell holds too much text (${CELL_MAX} characters at most).`);
    if ((text += len) > TEXT_MAX) throw new Error('The file holds too much text. Split it into smaller files.');
  }
  opened.set(buffer, sheet);
  return sheet;
}

function readRows(buffer) {
  const sheet = firstSheet(buffer);
  // Header row 1; columns are matched by header name, so order doesn't matter.
  const rows = XLSX.utils.sheet_to_json(sheet, { defval: '', raw: true });
  return rows.map((r) => {
    const clean = {};
    for (const [k, v] of Object.entries(r)) clean[String(k).trim()] = v;
    return clean;
  });
}

/**
 * The same rows as readRows, but each cell as the text Excel displays (dates, numbers
 * and leading zeros exactly as shown), keeping only non-empty cells, in column order.
 */
function readDisplayRows(buffer) {
  const sheet = firstSheet(buffer);
  const rows = XLSX.utils.sheet_to_json(sheet, { defval: '', raw: false });
  return rows.map((r) => Object.entries(r)
    .map(([h, v]) => ({ h: String(h).trim(), v: String(v) }))
    // a cell that looks like the server's encrypted text is left out (it would be decrypted and shown)
    .filter((x) => x.h && x.v.trim() !== '' && !/^\s*enc:/i.test(x.v)));
}

/** Header names in the first sheet's first row. */
function readHeaders(buffer) {
  const sheet = firstSheet(buffer);
  const first = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '', range: { s: { r: 0, c: 0 }, e: { r: 0, c: 299 } } })[0] || []; // the first row only
  return new Set(first.map((h) => String(h).trim()).filter(Boolean));
}

// Which columns feed each stored field. When NONE of a field's columns is in the file
// (e.g. a partial export), the import keeps the current value instead of clearing it.
const FIELD_COLUMNS = {
  ref: ['Ref'], contractDate: ['ContractDate'], reportNo: ['ReportNo'], reportDate: ['ReportDate'],
  clientType: ['ClientType'], hotelsLevel: ['HotelsLevel'],
  'client.name': ['ClientName'], 'client.spouseName': ['WifeName'], 'client.job': ['Job'], 'client.nationality': ['Nationality'],
  'client.address': ['Address'], 'client.area': ['Area'], 'client.email': ['E_Mail'], 'client.phones': ['Phone1', 'Phone2', 'Phone3'],
  'client.idType': ['IDType'], 'client.idNumber': ['IDNumber'],
  pax: ['Pax'], nights: ['Nights'], umrahCount: ['Omras_FromSoldNights'], yearsOfContract: ['YearsOfContract'],
  endOfContract: ['EndOfContract', 'EndOfContract_Manual'], delivery: ['ContractDelivery', 'ContractDeliveryDate'],
  remarks: ['Remarks'], sheetNotes: ['CancelationReason'], purchaseType: ['KindOfPurchase'],
  purchasePrice: ['PurchasePrice'], deposit: ['Deposit'], depositCollected: ['DepositPartsCollected_Total'],
  installmentPlan: Array.from({ length: 10 }, (_, i) => ['NPs' + (i + 1), 'Amount' + (i + 1)]).flat(),
  installmentEveryMonths: ['Every'], firstDueDate: ['FirstDueDate'], installmentsCollected: ['CollectedInstallments'],
  installmentsPaidCount: ['NoOfCollected'], discounts: ['Discounts'], nextDue: ['NextDueDate', 'NextCheckAmount'],
  cancellation: ['CXL'], office: ['Office'], officeRef: ['OfficeRef'], csOffice: ['CSOffice'],
  team: ['CollectionSV', 'Collector', 'Sales'], accountOwner: ['CurrentAccount'], nightsUsed: ['UsedNights'],
  reservedNights: ['ReservedNights'], umrahFees: ['TotalOmrasFees', 'TotalOmrasPaidFees'], lastTrip: ['LastTripNo', 'LastTripDate'],
  lastUse: ['LastUse'], umrahStatus: ['OmraStatus'], hajj: ['UsedHajj', 'BalanceHajj'], sentToAlex: ['SentToAlx'],
  isActive: ['Active'], flags: ['UC', 'Full', 'PC', 'CXL']
};

const getPath = (o, path) => path.split('.').reduce((x, k) => (x == null ? undefined : x[k]), o);
function setPath(o, path, value) {
  const keys = path.split('.');
  let x = o;
  for (let i = 0; i < keys.length - 1; i++) { if (x[keys[i]] == null || typeof x[keys[i]] !== 'object') x[keys[i]] = {}; x = x[keys[i]]; }
  if (value === undefined) delete x[keys[keys.length - 1]]; else x[keys[keys.length - 1]] = value;
}

/** For fields whose columns aren't in this file, put back the value already stored. */
function keepMissingColumns(newDoc, oldDoc, present) {
  const out = JSON.parse(JSON.stringify(newDoc));
  for (const [path, cols] of Object.entries(FIELD_COLUMNS)) {
    if (cols.some((c) => present.has(c))) continue;
    const old = getPath(oldDoc, path);
    setPath(out, path, old === undefined ? undefined : JSON.parse(JSON.stringify(old)));
  }
  // Sheet columns that aren't in this file keep their stored values; the file's columns win.
  if (oldDoc.sheet && oldDoc.sheet.length) {
    const fresh = out.sheet || [];
    const kept = oldDoc.sheet.filter((x) => !present.has(x.h));
    out.sheet = [...fresh, ...kept];
    if (!out.sheet.length) delete out.sheet;
  }
  // Drop objects left empty, the way the database stores them.
  for (const k of Object.keys(out)) {
    if (out[k] && typeof out[k] === 'object' && !Array.isArray(out[k]) && !Object.keys(out[k]).length) delete out[k];
  }
  return out;
}

/* ---------------- cell helpers ---------------- */

const isBlank = (v) => v === '' || v === null || v === undefined || (typeof v === 'string' && v.trim() === '');
// a cell that looks like the server's encrypted text ("enc:...") is left out: it would be decrypted and shown
const str = (v) => (isBlank(v) || /^\s*enc:/i.test(String(v)) ? undefined : String(v).trim());

function num(v) {
  if (isBlank(v)) return undefined;
  if (typeof v === 'number') return v;
  const x = Number(String(v).replace(/,/g, '').trim());
  return isFinite(x) ? x : NaN;
}

const flag = (v) => v === 1 || v === true || String(v).trim() === '1';

// Excel serial number, Date, or text ("2021-12-05", "5/12/2021") → "YYYY-MM-DD".
function toDate(v) {
  if (isBlank(v)) return undefined;
  if (typeof v === 'number') {
    const p = XLSX.SSF.parse_date_code(v);
    if (!p || !p.y) return null;
    return `${p.y}-${String(p.m).padStart(2, '0')}-${String(p.d).padStart(2, '0')}`;
  }
  if (v instanceof Date) return isNaN(v) ? null : v.toISOString().slice(0, 10);
  const s = String(v).trim();
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
  m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/); // day/month/year (Egyptian format)
  if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  return null;
}

const PURCHASE_TYPES = { 'تقسيط': 'installments', 'كاش': 'cash', installments: 'installments', cash: 'cash' };
const UMRAH_STATUS = { 'حجز': 'booked', 'تم الاستخدام': 'used', booked: 'booked', used: 'used' };

/* ---------------- one row → one contract ---------------- */

function rowToContract(r, rowNo, warn, present) {
  // Only warn about columns the file actually has.
  const has = (...cols) => !present || cols.some((c) => present.has(c));
  const contractNo = str(r.ContractNo);
  const w = (message) => warn({ row: rowNo, contractNo, message });

  const date = (col) => {
    const d = toDate(r[col]);
    if (d === null) { w(`${col}: unreadable date`); return undefined; }
    return d;
  };
  const number = (col) => {
    const x = num(r[col]);
    if (Number.isNaN(x)) { w(`${col}: not a number`); return undefined; }
    return x;
  };

  // Installment plan: NPs1..10 (count) paired with Amount1..10, non-empty pairs only.
  const installmentPlan = [];
  for (let i = 1; i <= 10; i++) {
    const count = number('NPs' + i);
    const amount = number('Amount' + i);
    if (count || amount) {
      if (!count || amount === undefined) w(`NPs${i}/Amount${i}: incomplete installment pair`);
      else if (!Number.isInteger(count) || count < 1 || count > 600) w(`NPs${i}: ${count} installments is not 1 to 600; pair left out`); // as the contract form
      else installmentPlan.push({ count, amount });
    }
  }

  const phones = ['Phone1', 'Phone2', 'Phone3']
    .map((col) => ({ col, value: normalizePhone(r[col]) }))
    .filter((p) => p.value);
  phones.forEach((p) => { if (!isValidPhone(p.value)) w(`${p.col}: phone has ${p.value.length} digits (expected 11)`); });
  if (!phones.length && has('Phone1', 'Phone2', 'Phone3')) w('no phone number');

  const purchaseRaw = str(r.KindOfPurchase);
  const umrahRaw = str(r.OmraStatus);
  const isCancelled = flag(r.CXL);
  const notesText = str(r.CancelationReason);

  const c = {
    contractNo,
    ref: str(r.Ref),
    contractDate: date('ContractDate'),
    reportNo: str(r.ReportNo),
    reportDate: date('ReportDate'),
    clientType: str(r.ClientType),
    hotelsLevel: number('HotelsLevel'),
    client: {
      name: str(r.ClientName),
      spouseName: str(r.WifeName),
      job: str(r.Job),
      nationality: str(r.Nationality),
      address: str(r.Address),
      area: str(r.Area),
      email: str(r.E_Mail),
      phones: [...new Set(phones.map((p) => p.value))],
      idType: str(r.IDType),
      idNumber: str(r.IDNumber)
    },
    pax: number('Pax'),
    nights: number('Nights') || 0,
    umrahCount: number('Omras_FromSoldNights'),
    yearsOfContract: number('YearsOfContract'),
    endOfContract: date('EndOfContract_Manual') || date('EndOfContract'),
    delivery: { method: str(r.ContractDelivery), date: date('ContractDeliveryDate') },
    remarks: str(r.Remarks),
    // Only a real cancellation reason for CXL contracts; otherwise it's a general note.
    sheetNotes: isCancelled ? undefined : notesText,
    purchaseType: PURCHASE_TYPES[purchaseRaw] || '',
    purchasePrice: number('PurchasePrice') || 0,
    deposit: number('Deposit') || 0,
    depositCollected: number('DepositPartsCollected_Total') || 0,
    installmentPlan,
    installmentEveryMonths: number('Every'),
    firstDueDate: date('FirstDueDate'),
    installmentsCollected: number('CollectedInstallments') || 0,
    installmentsPaidCount: number('NoOfCollected') || 0,
    discounts: number('Discounts') || 0,
    nextDue: { date: date('NextDueDate'), amount: number('NextCheckAmount') },
    cancellation: isCancelled
      ? {
          reason: notesText,
          totalPaid: number('TotalPaidManualToCancel'),
          fees: number('CancelationFees'),
          refunded: number('RefundedAmount'),
          usedNightsCost: number('UsedNightsCost_Cancelation')
        }
      : undefined,
    office: str(r.Office),
    officeRef: str(r.OfficeRef),
    csOffice: str(r.CSOffice),
    team: { collectionSupervisor: str(r.CollectionSV), collector: str(r.Collector), sales: str(r.Sales) },
    accountOwner: str(r.CurrentAccount),
    nightsUsed: number('UsedNights') || 0,
    reservedNights: number('ReservedNights'),
    umrahFees: { total: number('TotalOmrasFees'), paid: number('TotalOmrasPaidFees') },
    lastTrip: { no: str(r.LastTripNo), date: date('LastTripDate') },
    lastUse: date('LastUse'),
    umrahStatus: UMRAH_STATUS[umrahRaw] || '',
    hajj: { used: number('UsedHajj'), balance: number('BalanceHajj') },
    sentToAlex: flag(r.SentToAlx),
    isActive: isBlank(r.Active) ? true : flag(r.Active),
    flags: { UC: flag(r.UC), Full: flag(r.Full), PC: flag(r.PC), CXL: isCancelled }
  };

  if (purchaseRaw && !PURCHASE_TYPES[purchaseRaw]) w(`KindOfPurchase: unknown value`);
  if (umrahRaw && !UMRAH_STATUS[umrahRaw]) w(`OmraStatus: unknown value`);

  // Cross-checks against the sheet's own numbers.
  const planTotal = planTotals(installmentPlan).amount;
  const sheetTotal = num(r.TotalInstallments);
  if (has('NPs1') && typeof sheetTotal === 'number' && !Number.isNaN(sheetTotal) && sheetTotal !== planTotal) {
    w(`sheet TotalInstallments (${sheetTotal}) ≠ plan total (${planTotal}); calculations use the plan, the sheet's value is kept in Sheet data`);
  }
  if (c.purchaseType === 'installments' && has('NPs1') && has('PurchasePrice') && has('Deposit') && planTotal !== c.purchasePrice - c.deposit) {
    w(`plan total (${planTotal}) ≠ price − deposit (${c.purchasePrice - c.deposit})`);
  }
  if (has('Nights') && has('UsedNights') && c.nights - c.nightsUsed < 0) w(`negative nights balance (${c.nights - c.nightsUsed})`);

  return c;
}

/* ---------------- comparing with what's stored ---------------- */

// Fields the import never compares or overwrites. The last ones are set on the website only
// (nights booked there, blocked / archived by the Admin, Hajj type).
const WEBSITE_KEYS = ['username', 'source', 'createdBy', 'updatedBy', 'websiteNights', 'blocked', 'archived', 'hajjType', 'payments', 'extensions', 'upgrades', 'giftOf', 'giftsAllowed', 'comments'];
const SYSTEM_KEYS = ['_id', '__v', 'createdAt', 'updatedAt', ...WEBSITE_KEYS];

// Same shape the database would store: Mongoose casting + defaults, empty objects removed.
function normalizedDoc(raw) {
  const obj = new Contract(raw).toObject({ minimize: true, depopulate: true });
  SYSTEM_KEYS.forEach((k) => delete obj[k]);
  return JSON.parse(JSON.stringify(obj));
}

function stable(v) {
  if (Array.isArray(v)) return v.map(stable);
  if (v && typeof v === 'object') {
    return Object.keys(v).sort().reduce((o, k) => { o[k] = stable(v[k]); return o; }, {});
  }
  return v;
}

function changedKeys(oldDoc, newDoc) {
  const keys = new Set([...Object.keys(oldDoc), ...Object.keys(newDoc)]);
  return [...keys].filter((k) => JSON.stringify(stable(oldDoc[k])) !== JSON.stringify(stable(newDoc[k]))).sort();
}

/* ---------------- main entry ---------------- */

/**
 * Import contracts from a spreadsheet buffer.
 * Upserts by contractNo, keeps any linked `username`, never deletes contracts.
 * With dryRun, nothing is written and the same report is returned.
 */
async function importContracts(buffer, { dryRun = false } = {}) {
  const rows = readRows(buffer);
  const present = readHeaders(buffer);
  if (!present.has('ContractNo')) throw new Error('The file has no "ContractNo" column.');
  const warnings = [];
  const skipped = [];
  const parsed = [];
  const seen = new Set();
  const nextSuffix = new Map(); // number → the next "-n" to try (a number repeated 50,000 times stays quick)
  const rowOf = new Map(); // contract no. → its Excel row (for the warnings)

  const display = readDisplayRows(buffer);

  rows.forEach((r, i) => {
    const rowNo = i + 2; // Excel row number (row 1 is the header)
    const values = Object.values(r);
    if (values.every(isBlank)) return; // a row with nothing in it at all
    // Every row is kept. A row without a ContractNo (e.g. a summary row) is stored under
    // "REF-<Ref>" (or "ROW-<row no.>" when it has no Ref either), and marked as such.
    let contractNo = str(r.ContractNo);
    let row = r;
    let noNumber = false;
    if (!contractNo) {
      noNumber = true;
      contractNo = str(r.Ref) ? `REF-${str(r.Ref)}` : `ROW-${rowNo}`;
      row = { ...r, ContractNo: contractNo };
      warnings.push({ row: rowNo, contractNo, message: `no ContractNo in the sheet; kept as ${contractNo}` });
    }
    // Nothing is dropped for being a repeat: shared names and phones are normal, and a
    // contract number used twice in the file is kept as "<no>-2", "<no>-3", ...
    // (same suffix on every import of the same file, so re-imports stay stable).
    if (seen.has(contractNo)) {
      const original = contractNo;
      let n = nextSuffix.get(original) || 2;
      while (seen.has(`${original}-${n}`)) n++;
      nextSuffix.set(original, n + 1);
      contractNo = `${original}-${n}`;
      row = { ...r, ContractNo: contractNo };
      warnings.push({ row: rowNo, contractNo, message: `contract no. ${original} is used more than once in the file; this row was kept as ${contractNo}` });
    }
    seen.add(contractNo);
    const doc = rowToContract(row, rowNo, (wn) => warnings.push(wn), present);
    doc.sheet = display[i] && display[i].length ? display[i] : undefined; // the row exactly as in the file
    if (noNumber) doc.noContractNo = true;
    rowOf.set(contractNo, rowNo);
    parsed.push(normalizedDoc(doc));
  });

  const existing = await Contract.find({ contractNo: { $in: parsed.map((p) => p.contractNo) } }).lean();
  const byNo = new Map(existing.map((e) => [e.contractNo, e]));

  const toCreate = [];
  const toUpdate = [];
  let unchanged = 0;
  const ops = [];       // new contracts (written together)
  const replaces = [];  // changed contracts: { old, replacement }

  for (const parsedDoc of parsed) {
    const old = byNo.get(parsedDoc.contractNo);
    if (!old) {
      toCreate.push(parsedDoc.contractNo);
      ops.push({ insertOne: { document: parsedDoc } });
      continue;
    }
    const oldComparable = JSON.parse(JSON.stringify(old));
    SYSTEM_KEYS.forEach((k) => delete oldComparable[k]);
    if (oldComparable.client) { delete oldComparable.client.phonesFp; delete oldComparable.client.idFp; } // made from the fields
    // Columns missing from this file keep their stored values.
    const doc = keepMissingColumns(parsedDoc, oldComparable, present);
    // A cancellation made on the website (it has "by") stays, even if the sheet doesn't show it yet;
    // the sheet can add its own values (fees, refund), but who/when/date stay the website's.
    const webCancel = old.cancellation && old.cancellation.by;
    if (webCancel) {
      doc.cancellation = { ...(doc.cancellation || {}), ...oldComparable.cancellation };
      doc.flags = { ...(doc.flags || {}), CXL: true };
    }
    const changes = changedKeys(oldComparable, doc);
    if (!changes.length) { unchanged++; continue; }
    toUpdate.push({ contractNo: doc.contractNo, fields: changes });
    // Replace the imported fields, but keep the client-account link, who created it and what was set on the website.
    const replacement = { ...doc, createdAt: old.createdAt, updatedAt: new Date() };
    WEBSITE_KEYS.forEach((k) => { if (old[k] !== undefined && old[k] !== null) replacement[k] = old[k]; });
    if (webCancel) replacement.cancellation = { ...(doc.cancellation || {}), ...old.cancellation }; // keeps real dates
    // An extension made on the website moves the end date; the sheet doesn't know about it.
    if ((old.extensions || []).length) replacement.endOfContract = old.endOfContract;
    // An upgrade or downgrade made on the website changed these; the sheet doesn't know about it either.
    if ((old.upgrades || []).length) ['hotelsLevel', 'nights', 'yearsOfContract', 'endOfContract', 'purchasePrice'].forEach((k) => { replacement[k] = old[k]; });
    replaces.push({ old, replacement });
  }

  if (!dryRun && (ops.length || replaces.length)) {
    await Contract.ensureIndexesUpToDate();
    if (ops.length) await Contract.bulkWrite(Contract.encryptOps(ops), { ordered: false });
    // Each contract is replaced only if nothing changed it since it was read above. A payment, booking
    // or comment saved on the website during the import is never overwritten: that contract is left
    // as it is and listed, to import again.
    for (const { old, replacement } of replaces) {
      const r = await Contract.replaceOne({ _id: old._id, updatedAt: old.updatedAt == null ? null : old.updatedAt }, replacement);
      if (r.matchedCount) continue;
      const i = toUpdate.findIndex((u) => u.contractNo === old.contractNo);
      if (i >= 0) toUpdate.splice(i, 1);
      warnings.push({ row: rowOf.get(old.contractNo), contractNo: old.contractNo, message: 'changed on the website during the import, so it was not updated; import the file again' });
    }
  }

  return {
    dryRun,
    rowsRead: rows.length,
    contractsInFile: parsed.length,
    toCreate,
    toUpdate,
    unchanged,
    skipped,
    warnings
  };
}

module.exports = { importContracts, readRows, readHeaders, rowToContract, toDate };
