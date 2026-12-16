// Checks the contract money sums with made-up contracts (no database, no real data).
// Run: npm test (in backend/)
const test = require('node:test');
const assert = require('node:assert/strict');
const { addMonths, computeContract } = require('../lib/contractCalc');

// 6 installments of 1,000 every month from 2026-01-31; price 10,000 with 4,000 deposit.
const base = {
  contractNo: 'ZZTEST-1', purchasePrice: 10000, depositCollected: 4000,
  installmentPlan: [{ count: 6, amount: 1000 }], installmentEveryMonths: 1, firstDueDate: '2026-01-31'
};

test('a month after the 31st is the last day of the next month (like Excel EDATE)', () => {
  assert.equal(addMonths('2026-01-31', 1), '2026-02-28');
  assert.equal(addMonths('2028-01-31', 1), '2028-02-29');
  assert.equal(addMonths('2026-11-15', 2), '2027-01-15');
});

test('a partial payment fills installments in order', () => {
  const c = computeContract({ ...base, installmentsCollected: 1500 }, '2026-01-01');
  assert.deepEqual(c.schedule.slice(0, 3).map((r) => [r.paid, r.state]), [[1000, 'paid'], [500, 'partial'], [0, 'upcoming']]);
  assert.equal(c.installmentsBalance, 4500);
  assert.equal(c.totalPaid, 5500);
  assert.deepEqual(c.nextDue, { date: '2026-02-28', amount: 500 });
});

test('a discount counts like a payment against the installments', () => {
  const c = computeContract({ ...base, installmentsCollected: 4000, discounts: 2000 }, '2026-12-01');
  assert.equal(c.installmentsBalance, 0);
  assert.equal(c.status, 'paid');
  assert.equal(c.overdueCount, 0);
});

test('an installment is overdue only after its due day', () => {
  assert.equal(computeContract(base, '2026-01-31').overdueCount, 0);
  const next = computeContract(base, '2026-02-01');
  assert.equal(next.overdueCount, 1);
  assert.equal(next.overdueAmount, 1000);
});

test('payments entered on the website are added to the imported ones', () => {
  const c = computeContract({ ...base, installmentsCollected: 1000, payments: [{ kind: 'installment', amount: 1000 }, { kind: 'deposit', amount: 500 }] }, '2026-01-01');
  assert.equal(c.installmentsCollected, 2000);
  assert.equal(c.depositCollected, 4500);
  assert.equal(c.totalPaid, 6500);
});

test('upgrade: the extra is owed apart from the installments, and blocks "paid" until settled', () => {
  const up = { ...base, installmentsCollected: 6000, upgrades: [{ type: 'upgrade', diff: 2000 }], payments: [{ kind: 'upgrade', amount: 500, date: '2026-02-01' }] };
  const c = computeContract(up, '2026-08-01');
  assert.equal(c.installmentsBalance, 0);
  assert.equal(c.upgradeBalance, 1500);
  assert.equal(c.totalPaid, 4000 + 6000 + 500);
  assert.equal(c.status, 'active');                      // still owes the upgrade
  const settled = computeContract({ ...up, payments: [...up.payments, { kind: 'upgrade', amount: 1500, date: '2026-03-01' }] }, '2026-08-01');
  assert.equal(settled.upgradeBalance, 0);
  assert.equal(settled.status, 'paid');
});

test('downgrade: the lower price comes off the installments; past the debt it is a refund', () => {
  const half = computeContract({ ...base, installmentsCollected: 1000, upgrades: [{ type: 'downgrade', diff: -2000 }] }, '2026-08-01');
  assert.equal(half.downgradeCredit, 2000);
  assert.equal(half.installmentsBalance, 6000 - 1000 - 2000);
  assert.equal(half.refundDue, 0);
  assert.equal(half.schedule.filter((r) => r.state === 'paid').length, 3);   // the credit pays installments in order
  const over = computeContract({ ...base, installmentsCollected: 5000, upgrades: [{ type: 'downgrade', diff: -3000 }] }, '2026-08-01');
  assert.equal(over.refundDue, 2000);
  // A downgrade after an unpaid upgrade first cancels what the upgrade added.
  const both = computeContract({ ...base, upgrades: [{ type: 'upgrade', diff: 1000 }, { type: 'downgrade', diff: -600 }] }, '2026-08-01');
  assert.equal(both.upgradeBalance, 400);
  assert.equal(both.downgradeCredit, 0);
});

test('a pending installment (its collection sheet not printed yet) does not count as paid', () => {
  const c = computeContract({ ...base, payments: [{ kind: 'installment', amount: 1000, pending: true }, { kind: 'installment', amount: 1000 }] }, '2026-01-01');
  assert.equal(c.installmentsCollected, 1000);
  assert.equal(c.pendingInstallments, 1000);
  assert.equal(c.installmentsBalance, 5000);
});

test('a payment over several installments splits into one part per installment', () => {
  const { splitByDues } = require('../lib/collectionSheets');
  const c = { ...base, payments: [{ kind: 'installment', amount: 300 }] };
  const before = computeContract(c, '2026-01-01');
  const parts = splitByDues(before, c, 2000);
  assert.deepEqual(parts.map((p) => [p.amount, p.dues.map((d) => d.no)]), [[700, [1]], [1000, [2]], [300, [3]]]);
});
