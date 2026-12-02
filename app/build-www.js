// Builds app/www (what goes inside the phone app) from the website folder (../frontend, or FF_SRC).
//   set FF_SRC=frontend-next && node build-www.js   → the rebuilt site (preview)
// The app talks to the live server: FF_SERVER (default https://fourferrets.net).
//   node build-www.js                       → live server
//   set FF_SERVER=http://192.168.1.20:5000 && node build-www.js   → a test server on the office network
const fs = require('fs');
const path = require('path');

const SRC = path.join(__dirname, '..', process.env.FF_SRC || 'frontend');
const OUT = path.join(__dirname, 'www');
const SERVER = (process.env.FF_SERVER || 'https://fourferrets.net').replace(/\/+$/, '');
// Not needed inside the app (the website's offline copy and install banner files).
const SKIP = new Set(['node_modules', 'package.json', 'package-lock.json', 'sw.js', 'preview-server.js']);

// Start clean; if a file is in use (e.g. a test server showing the folder), copy over it instead.
try { fs.rmSync(OUT, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch (e) { console.warn('Could not empty app/www (in use); copying over it.'); }
(function copy(from, to) {
  fs.mkdirSync(to, { recursive: true });
  for (const name of fs.readdirSync(from)) {
    if (SKIP.has(name) || name.startsWith('.')) continue;
    const a = path.join(from, name), b = path.join(to, name);
    if (fs.statSync(a).isDirectory()) copy(a, b); else fs.copyFileSync(a, b);
  }
})(SRC, OUT);

// Tell each site in the app (the site, and the staff portal in staff/ after the switch) where the server is.
// The rebuilt site reads it from js/app-config.js (no inline script); the first site gets it before i18n.js.
const config = `window.FF_APP_SERVER = ${JSON.stringify(SERVER)};\n`;
for (const dir of [OUT, path.join(OUT, 'staff')]) {
  const indexFile = path.join(dir, 'index.html');
  if (!fs.existsSync(indexFile)) continue;
  const cfg = path.join(dir, 'js', 'app-config.js');
  if (fs.existsSync(cfg)) { fs.writeFileSync(cfg, config); continue; }
  let html = fs.readFileSync(indexFile, 'utf8');
  if (!html.includes('<script src="js/i18n.js"></script>')) throw new Error(`${path.relative(OUT, indexFile) || 'index.html'} changed: could not add the server address`);
  html = html.replace('<script src="js/i18n.js"></script>', `<script>${config.trim()}</script>\n<script src="js/i18n.js"></script>`);
  fs.writeFileSync(indexFile, html);
}
console.log(`App files ready in app/www (server: ${SERVER})`);
