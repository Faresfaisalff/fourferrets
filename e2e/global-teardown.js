// After the tests: remove every fake record and the run's passwords.
const fs = require('fs');
const path = require('path');
const db = require('./support/db');

module.exports = async () => {
  const removed = await db.cleanup();
  await db.disconnect();
  fs.rmSync(path.join(__dirname, '.auth'), { recursive: true, force: true });
  console.log('E2E clean-up:', JSON.stringify(removed));
};
