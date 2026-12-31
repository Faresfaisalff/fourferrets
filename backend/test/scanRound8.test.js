// Fixes from the scan of the parts the whole-project scan missed (made-up data only; nothing is written).
const test = require('node:test');
const assert = require('node:assert/strict');
const zlib = require('zlib');
const XLSX = require('xlsx');
const { redactContract } = require('../lib/permissions');

test('F8/F9: without the contract section, extension end dates and their fee note are hidden; nightsUsedUp needs nights', () => {
  const c = { contractNo: 'ZZ1', endOfContract: '2030-01-01', extensions: [{ fromEnd: '2029-01-01', toEnd: '2030-01-01', fee: 100 }],
    payments: [{ kind: 'extension', amount: 100, note: 'Extension to 2030-01-01' }, { kind: 'installment', amount: 5, note: 'cash' }],
    computed: { nightsUsedUp: true, nightsBalance: 0 } };
  const out = redactContract(c, ['client', 'payments']);
  assert.equal(out.extensions[0].toEnd, undefined);
  assert.equal(out.extensions[0].fromEnd, undefined);
  assert.equal(out.extensions[0].fee, 100);
  assert.equal(out.payments[0].note, 'Extension');
  assert.equal(out.payments[1].note, 'cash');
  assert.equal(out.computed.nightsUsedUp, undefined);
  const all = redactContract(c, ['client', 'payments', 'contract', 'nights']);
  assert.equal(all.extensions[0].toEnd, '2030-01-01');
  assert.equal(all.computed.nightsUsedUp, true);
});

const imp = require('../lib/contractImport');
const sheetOf = (rows) => XLSX.write({ SheetNames: ['S'], Sheets: { S: XLSX.utils.aoa_to_sheet(rows) } }, { type: 'buffer', bookType: 'xlsx' });

test('F1: a contract number repeated thousands of times is renamed quickly (dry run, no database)', async () => {
  const Contract = require('../models/Contract');
  const was = Contract.find;
  Contract.find = () => ({ lean: async () => [] });
  try {
    const rows = [['ContractNo'], ...Array.from({ length: 20000 }, () => ['ZZ7'])];
    const t0 = Date.now();
    const r = await imp.importContracts(sheetOf(rows), { dryRun: true });
    const ms = Date.now() - t0;
    assert.ok(ms < 12000, 'took ' + ms + ' ms');
    assert.ok(JSON.stringify(r).includes('ZZ7-20000'), 'the last repeat is ZZ7-20000');
  } finally { Contract.find = was; }
});

/** A one-file ZIP whose entry is a deflate stream of `bytes` zeros, its stated sizes set to `stated`. */
function zipBomb(bytes, stated) {
  const data = zlib.deflateRawSync(Buffer.alloc(bytes));
  const name = Buffer.from('xl/a.xml');
  const local = Buffer.alloc(30); local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(8, 8);
  local.writeUInt32LE(data.length, 18); local.writeUInt32LE(stated, 22); local.writeUInt16LE(name.length, 26);
  const central = Buffer.alloc(46); central.writeUInt32LE(0x02014b50, 0); central.writeUInt16LE(8, 10);
  central.writeUInt32LE(data.length, 20); central.writeUInt32LE(stated, 24); central.writeUInt16LE(name.length, 28); central.writeUInt32LE(0, 42);
  const cdAt = 30 + name.length + data.length;
  const end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(1, 8); end.writeUInt16LE(1, 10);
  end.writeUInt32LE(46 + name.length, 12); end.writeUInt32LE(cdAt, 16);
  return Buffer.concat([local, name, data, central, name, end]);
}

test('F2: a ZIP that lies about its unpacked size is refused before it is opened', () => {
  assert.throws(() => imp.readHeaders(zipBomb(200 * 1024 * 1024, 0)), /too big/);
  assert.throws(() => imp.readHeaders(Buffer.from('PKxx-not-a-zip')), /too big/);
  assert.throws(() => imp.readHeaders(zipBomb(1000, 3 * 1024 * 1024 * 1024)), /too big/); // says 3 GB, holds 1 KB
  assert.throws(() => imp.readHeaders(zipBomb(1000, 900)), /too big/);                    // says less than it holds
  const mixed = zipBomb(200 * 1024 * 1024, 0);
  mixed.writeUInt16LE(0, mixed.indexOf(Buffer.from([0x50, 0x4b, 0x01, 0x02])) + 10); // the list says "not packed"
  assert.throws(() => imp.readHeaders(mixed), /too big/);                           // ...its own header says packed
  assert.ok(imp.readHeaders(sheetOf([['ContractNo', 'Remarks'], ['1', 'x']])).has('ContractNo')); // a real file still opens
});

test('F5: one shared text used by many cells, or a huge cell, is refused', () => {
  const big = 'a'.repeat(20000);
  assert.throws(() => imp.readHeaders(sheetOf([['ContractNo', 'Remarks'], ['1', big]])), /too much text/);
  const wide = 'b'.repeat(9000);
  const rows = [['ContractNo', ...Array.from({ length: 150 }, (_, i) => 'C' + i)], ...Array.from({ length: 40 }, (_, r) => [String(r), ...Array(150).fill(wide)])];
  assert.throws(() => imp.readHeaders(sheetOf(rows)), /too much text/);
});
