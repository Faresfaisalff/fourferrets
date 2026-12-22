// The phone app's pages carry the server's security rule (CSP) as a meta tag (app/build-www.js), with the server
// added for data and pictures. Here the built app files are served from a made-up app address, pointed at this
// test server, with Capacitor imitated: the site and the staff dashboard must work with nothing blocked.
// Fake data only: the seeded ZZTEST client and Customer Service accounts.
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { test, expect } = require('@playwright/test');
const db = require('../support/db');
const { run } = require('../support/login');

const APP = path.join(__dirname, '..', '..', 'app');
const WWW = path.join(APP, 'www');
const ORIGIN = 'http://localhost:3200';            // nothing listens here: every file comes from app/www
const API = 'http://localhost:5000';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.webp': 'image/webp', '.json': 'application/json', '.mp4': 'video/mp4', '.woff2': 'font/woff2', '.ico': 'image/x-icon' };

test.use({ launchOptions: { args: ['--disable-features=LocalNetworkAccessChecks,BlockInsecurePrivateNetworkRequests'] } });
test.setTimeout(120000);
test.beforeAll(() => { execFileSync(process.execPath, ['build-www.js'], { cwd: APP, env: { ...process.env, FF_SERVER: API }, stdio: 'ignore' }); });
test.afterAll(async () => { await db.disconnect(); });

async function asApp(page, username) {
  const login = await (await fetch(API + '/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password: run().passwords[username] }) })).json();
  await page.route(ORIGIN + '/**', (r) => {
    let p = decodeURIComponent(new URL(r.request().url()).pathname);
    if (p.endsWith('/')) p += 'index.html';
    const f = path.join(WWW, p);
    if (!f.startsWith(WWW) || !fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
    r.fulfill({ body: fs.readFileSync(f), contentType: TYPES[path.extname(f)] || 'application/octet-stream' });
  });
  await page.addInitScript(({ token, user }) => {
    window.__blocked = [];
    document.addEventListener('securitypolicyviolation', (e) => window.__blocked.push(e.violatedDirective + ' ' + e.blockedURI));
    window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'android', Plugins: {
      SplashScreen: { hide() {} }, StatusBar: { setStyle() {}, setBackgroundColor() {} }, App: { addListener() {}, exitApp() {} } } };
    localStorage.setItem('ff_token', token); localStorage.setItem('ff_user', JSON.stringify(user)); localStorage.setItem('ff_lang', 'en');
  }, { token: login.token, user: login.user });
  const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  return errs;
}

test('the app pages carry the security rule, with the server added', () => {
  for (const f of ['index.html', 'staff/index.html']) {
    const html = fs.readFileSync(path.join(WWW, f), 'utf8');
    const csp = /http-equiv="Content-Security-Policy" content="([^"]+)"/.exec(html)[1];
    expect(csp).toContain("script-src 'self';");
    expect(csp).toContain('connect-src \'self\' ' + API);
    expect(csp).not.toContain('frame-ancestors');
    expect(html).not.toMatch(/<script>(?!<\/script>)/);          // no inline scripts (they would be blocked)
  }
});

test('client app: home and account work, nothing blocked', async ({ page }) => {
  const errs = await asApp(page, db.CLIENT);
  await page.goto(ORIGIN + '/index.html#/');
  await page.goto(ORIGIN + '/index.html#/account');
  await expect(page.getByText(db.CONTRACT).first()).toBeVisible({ timeout: 20000 });   // the contract came from the server
  expect(await page.evaluate(() => window.__blocked)).toEqual([]);
  expect(errs).toEqual([]);
});

test('staff app: dashboard and contracts work, nothing blocked', async ({ page }) => {
  const errs = await asApp(page, db.CS);
  await page.goto(ORIGIN + '/staff/index.html#/');
  await page.goto(ORIGIN + '/staff/index.html#/contracts');
  await expect(page.getByText(db.CONTRACT).first()).toBeVisible({ timeout: 20000 });
  expect(await page.evaluate(() => window.__blocked)).toEqual([]);
  expect(errs).toEqual([]);
});

test('a paper in the app opens in another app, never saved to Downloads', async ({ page }) => {
  await asApp(page, db.CS);
  await page.route(API + '/api/zz-paper', (r) => r.fulfill({ body: Buffer.from('ZZ fake picture'), contentType: 'image/jpeg' }));
  await page.addInitScript(() => {
    window.__calls = [];
    window.Capacitor.Plugins.FFPrint = { open: (o) => { window.__calls.push(['open', o]); return Promise.resolve(); },
      save: (o) => { window.__calls.push(['save', o]); return Promise.resolve({ where: 'Downloads' }); } };
  });
  await page.goto(ORIGIN + '/staff/index.html#/');
  const calls = await page.evaluate(async () => { (await import('/js/ui/papers.js')).download('/zz-paper', 'ZZ passport'); await new Promise((ok) => setTimeout(ok, 1500)); return window.__calls; });
  expect(calls.map((c) => c[0])).toEqual(['open']);
  expect(calls[0][1]).toMatchObject({ name: 'ZZ passport.jpg', mime: 'image/jpeg', data: Buffer.from('ZZ fake picture').toString('base64') });
});
