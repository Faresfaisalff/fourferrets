// Import contracts from an Excel file into MongoDB, from the terminal.
//
//   npm run import:contracts -- data-import/test.xlsx
//   npm run import:contracts -- data-import/test.xlsx --dry-run
//
// Same code path as POST /api/contracts/import.

require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const { importContracts } = require('../lib/contractImport');

async function main() {
  const args = process.argv.slice(2);
  const dryRun = args.includes('--dry-run');
  const file = args.find((a) => !a.startsWith('--'));
  if (!file) {
    console.error('Usage: npm run import:contracts -- <file.xlsx> [--dry-run]');
    process.exit(1);
  }
  const fullPath = path.resolve(process.cwd(), file);
  if (!fs.existsSync(fullPath)) {
    console.error('File not found:', fullPath);
    process.exit(1);
  }
  if (!process.env.MONGODB_URI) {
    console.error('Missing MONGODB_URI in backend/.env');
    process.exit(1);
  }

  await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 8000 });
  try {
    const report = await importContracts(fs.readFileSync(fullPath), { dryRun });

    console.log(dryRun ? '\nDRY RUN — nothing was written.\n' : '\nImport finished.\n');
    console.log(`Contracts in file : ${report.contractsInFile}`);
    console.log(`Created           : ${report.toCreate.length}`);
    console.log(`Updated           : ${report.toUpdate.length}`);
    console.log(`Unchanged         : ${report.unchanged}`);
    console.log(`Skipped rows      : ${report.skipped.length}`);
    report.skipped.forEach((s) => console.log(`  row ${s.row}${s.contractNo ? ' (' + s.contractNo + ')' : ''}: ${s.reason}`));
    if (report.toUpdate.length) {
      console.log('Updated contracts:');
      report.toUpdate.forEach((u) => console.log(`  ${u.contractNo}: ${u.fields.join(', ')}`));
    }
    console.log(`Warnings          : ${report.warnings.length}`);
    report.warnings.forEach((w) => console.log(`  row ${w.row} (${w.contractNo}): ${w.message}`));
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((err) => {
  console.error('Import failed:', err.message);
  process.exit(1);
});
