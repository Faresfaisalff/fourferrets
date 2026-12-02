// Local server for the website (no packages needed): node preview-server.js   (npm start in this folder)
//   http://localhost:3000/        the public site and client area
//   http://localhost:3000/staff/  the staff dashboard
// Phones on the same Wi-Fi: http://<this computer's address>:3000  (PORT=... to change the port).
// Files are gzip-compressed like on the live server (Nginx).
const http = require('http');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const PORT = Number(process.env.PORT) || 3000;
const ROOT = __dirname;
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json',
  '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
  '.mp4': 'video/mp4', '.woff2': 'font/woff2'
};

/** The file for a URL path, kept inside its folder (no ../ tricks). */
function fileFor(urlPath) {
  const root = ROOT;
  let rel = urlPath;
  if (rel === '/staff') return { redirect: '/staff/' };
  if (rel.endsWith('/')) rel += 'index.html';
  const full = path.normalize(path.join(root, rel));
  if (!full.startsWith(root + path.sep) && full !== root) return null;
  if (/preview-server\.js$|package(-lock)?\.json$/.test(full)) return null;
  return { full };
}

http.createServer((req, res) => {
  let urlPath;
  try { urlPath = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch (e) { res.writeHead(400).end(); return; }
  const f = fileFor(urlPath);
  if (f && f.redirect) { res.writeHead(301, { Location: f.redirect }).end(); return; }
  if (!f) { res.writeHead(404).end('Not found'); return; }
  fs.readFile(f.full, (err, data) => {
    if (err) { res.writeHead(404, { 'Content-Type': 'text/plain' }).end('Not found'); return; }
    const type = TYPES[path.extname(f.full).toLowerCase()] || 'application/octet-stream';
    // no-cache: the preview always shows the newest files
    const headers = { 'Content-Type': type, 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff', Vary: 'Accept-Encoding' };
    // compressed like the live server (Nginx gzip), so speed checks here are realistic
    if (/text|javascript|json|manifest|svg/.test(type) && /\bgzip\b/.test(req.headers['accept-encoding'] || '')) { headers['Content-Encoding'] = 'gzip'; data = zlib.gzipSync(data); }
    res.writeHead(200, headers);
    res.end(data);
  });
}).listen(PORT, () => console.log(`Four Ferrets site: http://localhost:${PORT}/  (staff: /staff/)`));
