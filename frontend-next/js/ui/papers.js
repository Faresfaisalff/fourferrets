// Private papers (booking photos and passports, Hajj IDs): picked in a form, uploaded one by one after the
// booking or application is made, viewed only with the login (never a public link). JPG/PNG/WEBP/PDF, 6 MB.
import { html } from '../core/html.js';
import { tr } from '../core/i18n.js';
import { api, API_BASE } from '../core/api.js';
import { getToken } from '../core/session.js';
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

/** Open a private paper in a new tab (fetched with the login, shown from memory). */
export async function view(path) {
  const win = window.open('', '_blank');
  try {
    const tk = getToken();
    const res = await fetch(API_BASE + path, { credentials: 'include', headers: tk ? { Authorization: 'Bearer ' + tk } : {} });
    if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || tr('hj.fileNotFound'));
    const url = URL.createObjectURL(await res.blob());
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
