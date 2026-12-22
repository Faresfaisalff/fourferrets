// Builds app/www (what goes inside the phone app) from the website folder (../frontend, or FF_SRC):
// the site, and the staff dashboard in staff/.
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

// Tell the site and the staff dashboard where the server is: both read it from js/app-config.js.
const config = `window.FF_APP_SERVER = ${JSON.stringify(SERVER)};\n`;
// The app shows its pages from files inside the app, so the server's security rule (CSP) never reaches them:
// each page gets the same rule as a meta tag, with the server added for data and pictures. frame-ancestors only
// works as a header (the app's pages can't be framed anyway).
const { PAGE_CSP } = require('../backend/lib/security');
const csp = PAGE_CSP.split(/;\s*/).filter((d) => d && !/^frame-ancestors\b/.test(d))
  .map((d) => (/^(connect-src|img-src|media-src|default-src)\b/.test(d) ? `${d} ${SERVER}` : d)).join('; ');
for (const dir of [OUT, path.join(OUT, 'staff')]) {
  const indexFile = path.join(dir, 'index.html');
  const cfg = path.join(dir, 'js', 'app-config.js');
  if (!fs.existsSync(indexFile) || !fs.existsSync(cfg)) throw new Error(`${path.relative(OUT, dir) || 'the site'}: index.html or js/app-config.js is missing`);
  fs.writeFileSync(cfg, config);
  let html = fs.readFileSync(indexFile, 'utf8');
  if (/http-equiv="Content-Security-Policy"/i.test(html) || !/<meta charset="[^"]*">/i.test(html)) throw new Error(`${path.relative(OUT, indexFile)}: could not add the security rule`);
  html = html.replace(/(<meta charset="[^"]*">)/i, `$1\n  <meta http-equiv="Content-Security-Policy" content="${csp}">`);
  fs.writeFileSync(indexFile, html);
}
console.log(`App files ready in app/www (server: ${SERVER})`);
