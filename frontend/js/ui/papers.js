// Private papers (booking photos and passports, Hajj IDs): picked in a form, uploaded one by one after the
// booking or application is made, viewed only with the login (never a public link). JPG/PNG/WEBP/PDF, 6 MB.
import { html } from '../core/html.js';
import { tr } from '../core/i18n.js';
import { api, API_BASE } from '../core/api.js';
import { getToken, IS_NATIVE, plugin } from '../core/session.js';
import { icon } from './icons.js';

export const ACCEPT = 'image/jpeg,image/png,image/webp,application/pdf';
export const MAX = 6 * 1024 * 1024;

/** A tile to pick one paper in a form (the chosen file is kept by the caller, since redraws empty inputs). */
export const pickTile = (label, file, data) => html`
  <label class="paper ${file ? 'is-done' : ''}">
    <b>${file ? '✓ ' : ''}${label}</b><small>${file ? file.name : tr('hj.chooseFile')}</small>
    <input type="file" accept="${ACCEPT}" ${data}>
  </label>`;

/** A tile for a paper already on the server: view, upload or replace. */
export const savedTile = (label, doc, { view, upload }) => html`
  <div class="paper ${doc ? 'is-done' : ''}">
    <b>${doc ? '✓ ' : ''}${label}</b>
    <span class="paper-acts">
      ${doc && view ? html`<button type="button" ${view}>${tr('hj.view')}</button>` : ''}
      ${upload ? html`<label>${tr(doc ? 'hj.replace' : 'hj.upload')}<input type="file" accept="${ACCEPT}" ${upload}></label>` : ''}
    </span>
  </div>`;

/** Upload one paper: url like /booking-docs/<id> or /hajj/applications/<id>/documents. */
export function upload(url, person, kind, file) {
  const fd = new FormData();
  fd.append('person', person); fd.append('kind', kind); fd.append('file', file);
  return api(url, { method: 'POST', body: fd });
}

/** Upload a list of { person, kind, file, who } one by one; returns the failures as text lines. */
export async function uploadAll(url, jobs) {
  const failed = [];
  for (const j of jobs) {
    try { await upload(url, j.person, j.kind, j.file); } catch (e) { failed.push(`${j.who}: ${j.label}: ${e.message}`); }
  }
  return { sent: jobs.length - failed.length, failed };
}

/** A private paper as a file in memory (fetched with the login: there is never a public link). */
export async function fetchPaper(path) {
  const tk = getToken();
  const res = await fetch(API_BASE + path, { credentials: 'include', headers: tk ? { Authorization: 'Bearer ' + tk } : {} });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || tr('hj.fileNotFound'));
  return res.blob();
}

/** Save a private paper to the computer as `name` (the extension comes from the file). */
export async function download(path, name) {
  try {
    const blob = await fetchPaper(path);
    const ext = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'application/pdf': 'pdf' }[blob.type] || 'bin';
    // the phone app's browser can't save downloads: the app saves it to Downloads/Four Ferrets (PrintPlugin.java)
    const app = plugin('FFPrint');
    if (app) {
      const { where } = await app.save({ name: `${String(name).trim() || 'paper'}.${ext}`, mime: blob.type, data: await base64(blob) });
      alert(tr('pp.saved').replace('{where}', where));
      return;
    }
    const url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = `${String(name).replace(/[\\/:*?"<>|]+/g, ' ').trim() || 'paper'}.${ext}`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  } catch (e) { alert(e.message); }
}

/** Print a private paper: a picture alone on the page; a PDF opens in the browser's viewer (its Print button). */
export async function printPaper(path) {
  if (IS_NATIVE) return printInApp(path);
  const win = window.open('', '_blank');
  try {
    const blob = await fetchPaper(path);
    const url = URL.createObjectURL(blob);
    if (!win) { window.open(url, '_blank'); return; }
    if (blob.type === 'application/pdf') { win.location = url; return; }
    win.document.title = tr('hj.papers');
    const img = win.document.createElement('img');
    img.style.cssText = 'display:block;max-width:100%;max-height:100vh;margin:0 auto';
    win.document.body.style.margin = '0';
    img.onload = () => { win.focus(); win.print(); };
    img.src = url;
    win.document.body.appendChild(img);
    setTimeout(() => URL.revokeObjectURL(url), 120000);
  } catch (e) { if (win) win.close(); alert(e.message); }
}

/** Open a private paper in a new tab (fetched with the login, shown from memory). */
export async function view(path) {
  if (IS_NATIVE) return viewInApp(path);
  const win = window.open('', '_blank');
  try {
    const url = URL.createObjectURL(await fetchPaper(path));
    if (win) win.location = url; else window.open(url, '_blank');
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  } catch (e) { if (win) win.close(); alert(e.message); }
}

/** True when the file is small enough; tells the person otherwise. */
export function okSize(file) {
  if (file && file.size > MAX) { alert(tr('hj.fileTooBig')); return false; }
  return true;
}

export { icon };

/* ---------- inside the phone app: no new tabs (they would open Chrome, which can't read the paper) ---------- */
const base64 = (blob) => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.onerror = no; r.readAsDataURL(blob); });

/** A picture full-screen over the app (tap ✕ to close). A PDF can't be shown here: the person is told to use Download. */
async function viewInApp(path) {
  let blob;
  try { blob = await fetchPaper(path); } catch (e) { alert(e.message); return; }
  if (!/^image\//.test(blob.type)) { alert(tr('pp.pdfInApp')); return; } // never save a passport to shared storage unasked
  const url = URL.createObjectURL(blob);
  // a <dialog> opened as a modal sits in the top layer, above any window already open (e.g. the staff papers window)
  const box = document.createElement('dialog');
  box.className = 'paper-view';
  box.setAttribute('aria-label', tr('hj.papers'));
  box.innerHTML = `<button type="button" class="paper-view-x" aria-label="${tr('nx.close')}">✕</button><img alt="">`;
  box.querySelector('img').src = url;
  const close = () => { if (box.open) box.close(); };
  box.addEventListener('close', () => { box.remove(); URL.revokeObjectURL(url); });
  box.querySelector('button').addEventListener('click', close);
  document.body.appendChild(box);
  box.showModal();
  box.querySelector('button').focus();
}

/** Print a picture with Android's print screen (the app prints its whole page, so only the picture is shown). */
async function printInApp(path) {
  const app = plugin('FFPrint');
  let blob;
  try { blob = await fetchPaper(path); } catch (e) { alert(e.message); return; }
  if (!app || !/^image\//.test(blob.type)) { alert(tr('pp.pdfInApp')); return; }
  const url = URL.createObjectURL(blob);
  const box = document.createElement('div');
  box.className = 'paper-print';
  const img = document.createElement('img');
  img.src = url; box.appendChild(img);
  document.body.appendChild(box);
  document.documentElement.classList.add('is-paper-printing');
  try {
    await new Promise((ok) => { if (img.complete) ok(); else { img.onload = img.onerror = ok; } });
    await app.print({ name: 'Four Ferrets' });
  } catch (e) { alert(e.message); } finally { document.documentElement.classList.remove('is-paper-printing'); box.remove(); URL.revokeObjectURL(url); }
}
