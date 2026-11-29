// Turns the "New contract" form (sent as nested JSON) into a Contract document,
// checking every field. Returns { doc } or { errors: { 'field.path': 'message' } }.

const { addMonths, planTotals, normalizePhone, isValidPhone } = require('./contractCalc');

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function minusOneDay(dateStr) {
  const d = new Date(dateStr + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

/** Default end of contract, the way the company sheet does it: start + N years − 1 day. */
function defaultEndOfContract(contractDate, years) {
  if (!DATE_RE.test(contractDate || '') || !(years > 0)) return undefined;
  return minusOneDay(addMonths(contractDate, Math.round(years * 12)));
}

function buildManualContract(body, createdBy) {
  const b = body || {};
  const errors = {};
  const err = (path, msg) => { if (!errors[path]) errors[path] = msg; };
  const get = (path) => path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), b);

  const text = (path, { required = false, max = 500 } = {}) => {
    const v = get(path);
    const s = v == null ? '' : String(v).trim();
    if (!s) { if (required) err(path, 'Required.'); return undefined; }
    if (s.length > max) { err(path, `Too long (max ${max} characters).`); return undefined; }
    return s;
  };
  const number = (path, { required = false, min = 0, max = 1e9, integer = false } = {}) => {
    const v = get(path);
    if (v === '' || v == null) { if (required) err(path, 'Required.'); return undefined; }
    const x = Number(v);
    if (!isFinite(x)) { err(path, 'Must be a number.'); return undefined; }
    if (integer && !Number.isInteger(x)) { err(path, 'Must be a whole number.'); return undefined; }
    if (x < min || x > max) { err(path, `Must be between ${min} and ${max}.`); return undefined; }
    return x;
  };
  const date = (path, { required = false } = {}) => {
    const v = get(path);
    if (v === '' || v == null) { if (required) err(path, 'Required.'); return undefined; }
    const s = String(v);
    if (!DATE_RE.test(s) || isNaN(new Date(s + 'T00:00:00Z'))) { err(path, 'Invalid date.'); return undefined; }
    return s;
  };
  const oneOf = (path, values, { required = false } = {}) => {
    const v = get(path);
    if (v === '' || v == null) { if (required) err(path, 'Required.'); return undefined; }
    if (!values.includes(v)) { err(path, 'Invalid choice.'); return undefined; }
    return v;
  };

  // --- Contract basics ---
  const contractNo = text('contractNo', { required: true, max: 30 });
  if (contractNo && !/^[A-Za-z0-9/_-]+$/.test(contractNo)) err('contractNo', 'Use only letters, numbers, - / _');
  const contractDate = date('contractDate', { required: true });
  const yearsOfContract = number('yearsOfContract', { required: true, min: 1, max: 30 });
  const nights = number('nights', { required: true, min: 1, max: 10000, integer: true });
  let endOfContract = date('endOfContract');
  if (!endOfContract && !errors.endOfContract) endOfContract = defaultEndOfContract(contractDate, yearsOfContract);
  if (endOfContract && contractDate && endOfContract < contractDate) err('endOfContract', 'Must be after the contract date.');
  let umrahCount = number('umrahCount', { min: 0, max: 1000, integer: true });
  if (umrahCount === undefined && nights) umrahCount = Math.floor(nights / 9); // 9 nights per Umrah (was 10 before 2026-11-29)

  // --- Client ---
  const phones = [];
  ['client.phones.0', 'client.phones.1', 'client.phones.2'].forEach((path) => {
    const raw = text(path, { max: 30 });
    if (!raw) return;
    const p = normalizePhone(raw);
    if (!isValidPhone(p)) err(path, 'Must be an 11-digit mobile number starting with 01.');
    else if (!phones.includes(p)) phones.push(p);
  });
  if (!phones.length && !errors['client.phones.0']) err('client.phones.0', 'At least one phone number is required.');
  const email = text('client.email', { max: 200 });
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) err('client.email', 'Invalid email address.');

  // --- Payments ---
  const purchaseType = oneOf('purchaseType', ['installments', 'cash'], { required: true });
  const purchasePrice = number('purchasePrice', { required: true, min: 1, max: 1e8 });
  let deposit = number('deposit', { required: purchaseType === 'installments', min: 0, max: 1e8 });
  if (purchaseType === 'cash' && purchasePrice) deposit = purchasePrice; // cash = paid in full up front
  if (deposit !== undefined && purchasePrice && deposit > purchasePrice) err('deposit', 'Cannot be more than the price.');
  let depositCollected = number('depositCollected', { min: 0, max: 1e8 });
  if (depositCollected === undefined) depositCollected = deposit || 0;
  if (deposit !== undefined && depositCollected > deposit) err('depositCollected', 'Cannot be more than the deposit.');

  let installmentPlan = [];
  let installmentEveryMonths, firstDueDate, installmentsCollected = 0, installmentsPaidCount = 0, discounts = 0;
  if (purchaseType === 'installments') {
    const rows = Array.isArray(b.installmentPlan) ? b.installmentPlan.slice(0, 10) : [];
    rows.forEach((row, i) => {
      const count = number(`installmentPlan.${i}.count`, { required: true, min: 1, max: 600, integer: true });
      if (errors[`installmentPlan.${i}.count`] && Number(row && row.count) > 600) errors[`installmentPlan.${i}.count`] = 'This box is the number of installments (e.g. 12 or 36), not the money. Write the amount of each installment in the next box.';
      const amount = number(`installmentPlan.${i}.amount`, { required: true, min: 1, max: 1e8 });
      if (count && amount) installmentPlan.push({ count, amount });
    });
    if (!rows.length) err('installmentPlan', 'Add at least one installment row.');
    installmentEveryMonths = number('installmentEveryMonths', { required: true, min: 1, max: 12, integer: true });
    firstDueDate = date('firstDueDate', { required: true });
    if (firstDueDate && contractDate && firstDueDate < contractDate) err('firstDueDate', 'Must be on or after the contract date.');
    installmentsCollected = number('installmentsCollected', { min: 0, max: 1e8 }) || 0;
    installmentsPaidCount = number('installmentsPaidCount', { min: 0, max: 600, integer: true }) || 0;
    discounts = number('discounts', { min: 0, max: 1e8 }) || 0;

    const plan = planTotals(installmentPlan);
    if (installmentPlan.length && purchasePrice && deposit !== undefined && plan.amount !== purchasePrice - deposit) {
      err('installmentPlan', `Installments add up to ${plan.amount}, but price − deposit is ${purchasePrice - deposit}.`);
    }
    if (installmentsCollected + discounts > plan.amount) err('installmentsCollected', 'More than the installments total.');
    if (installmentsPaidCount > plan.count) err('installmentsPaidCount', 'More than the number of installments.');
  }

  // --- Nights & trips ---
  const nightsUsed = number('nightsUsed', { min: 0, max: 10000, integer: true }) || 0;
  const reservedNights = number('reservedNights', { min: 0, max: 10000, integer: true });
  const umrahStatus = oneOf('umrahStatus', ['booked', 'used', '']) || '';

  const office = text('office', { required: true, max: 100 });

  if (Object.keys(errors).length) return { errors };

  const doc = {
    contractNo,
    ref: text('ref', { max: 30 }),
    contractDate,
    reportNo: text('reportNo', { max: 30 }),
    reportDate: date('reportDate'),
    clientType: text('clientType', { max: 30 }) || 'Contract',
    hotelsLevel: number('hotelsLevel', { min: 1, max: 7, integer: true }),
    client: {
      name: text('client.name', { required: true, max: 200 }),
      spouseName: text('client.spouseName', { max: 200 }),
      job: text('client.job', { max: 200 }),
      nationality: text('client.nationality', { max: 50 }),
      address: text('client.address', { max: 300 }),
      area: text('client.area', { max: 100 }),
      email,
      phones,
      idType: text('client.idType', { max: 50 }),
      idNumber: text('client.idNumber', { max: 30 })
    },
    pax: number('pax', { min: 1, max: 50, integer: true }),
    giftsAllowed: number('giftsAllowed', { min: 0, max: 20, integer: true }),
    nights,
    umrahCount,
    yearsOfContract,
    endOfContract,
    delivery: { method: text('delivery.method', { max: 100 }), date: date('delivery.date') },
    remarks: text('remarks', { max: 2000 }),
    purchaseType,
    purchasePrice,
    deposit: deposit || 0,
    depositCollected,
    installmentPlan,
    installmentEveryMonths,
    firstDueDate,
    installmentsCollected,
    installmentsPaidCount,
    discounts,
    office,
    csOffice: text('csOffice', { max: 100 }),
    team: {
      collectionSupervisor: text('team.collectionSupervisor', { max: 100 }),
      collector: text('team.collector', { max: 100 }),
      sales: text('team.sales', { max: 100 })
    },
    accountOwner: text('accountOwner', { max: 100 }) || createdBy,
    nightsUsed,
    reservedNights,
    umrahFees: { total: number('umrahFees.total', { min: 0, max: 1e8 }), paid: number('umrahFees.paid', { min: 0, max: 1e8 }) },
    umrahStatus,
    hajj: { used: number('hajj.used', { min: 0, max: 100, integer: true }), balance: number('hajj.balance', { min: 0, max: 100, integer: true }) },
    isActive: true,
    source: 'manual',
    createdBy
  };
  // Any error raised while reading the optional fields above.
  if (Object.keys(errors).length) return { errors };
  return { doc };
}

module.exports = { buildManualContract, defaultEndOfContract };
