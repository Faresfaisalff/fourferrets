// npm run android:test → builds the app to talk to the system running on THIS computer
// (http://<this computer's network address>:5000) and opens it in Android Studio.
// For trying the app before the website is online. Never upload this build to Google Play:
// for the store, run "npm run android" (live https server) and build again.
const os = require('os');
const { execSync } = require('child_process');

const ips = Object.values(os.networkInterfaces()).flat()
  .filter((n) => n && n.family === 'IPv4' && !n.internal && /^(192\.168|10\.|172\.(1[6-9]|2\d|3[01]))/.test(n.address))
  .map((n) => n.address);
if (!ips.length) { console.error('This computer is not on a network (Wi-Fi / cable). Connect it and try again.'); process.exit(1); }
const server = `http://${ips[0]}:5000`;
const env = { ...process.env, FF_SERVER: server };
const run = (cmd) => execSync(cmd, { stdio: 'inherit', env, cwd: __dirname });

console.log(`\nTEST app → server ${server}\n(The backend must be running on this computer: cd backend && npm run dev)\n`);
run('node build-www.js');
run('npx cap sync android');
run('npx cap open android');
console.log(`\nIn Android Studio press the green ▶ Run button. The app will use ${server}.`);
console.log('A real phone must be on the SAME Wi-Fi as this computer.\n');
