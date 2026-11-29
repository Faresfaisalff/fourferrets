// Before the tests: make the fake client, employee, contract and trip (support/db.js).
// The passwords are new each run and kept only in e2e/.auth/ (git-ignored), removed afterwards.
const fs = require('fs');
const path = require('path');
const db = require('./support/db');

module.exports = async () => {
  const made = await db.seed();
  await db.disconnect();
  fs.mkdirSync(path.join(__dirname, '.auth'), { recursive: true });
  fs.writeFileSync(path.join(__dirname, '.auth', 'run.json'), JSON.stringify(made));
};
