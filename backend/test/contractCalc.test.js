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
