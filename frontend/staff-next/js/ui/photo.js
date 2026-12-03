// Client profile photos: private, fetched with the login (never a public link), kept in memory only.
// Staff with the right access can add, change or remove one (square, at most 512 px, saved as JPG).
import { html } from '../../../js/core/html.js';
import { api, API_BASE } from '../../../js/core/api.js';
import { tr } from '../../../js/core/i18n.js';
import { getToken } from '../../../js/core/session.js';
import { icon } from '../../../js/ui/icons.js';

const cache = new Map(); // username → object URL or null
export async function photoUrl(username, fresh = false) {
  const k = String(username || '').toLowerCase();
  if (!k) return null;
  if (!fresh && cache.has(k)) return cache.get(k);
  try {
    const tk = getToken();
    const res = await fetch(`${API_BASE}/photos/${encodeURIComponent(k)}`, { credentials: 'include', headers: tk ? { Authorization: 'Bearer ' + tk } : {} });
    const url = res.status === 200 ? URL.createObjectURL(await res.blob()) : null;
    if (cache.get(k)) URL.revokeObjectURL(cache.get(k));
    cache.set(k, url);
    return url;
  } catch (e) { return null; }
}
/** Forget every photo (logout / session change). */
export function forgetPhotos() { cache.forEach((u) => u && URL.revokeObjectURL(u)); cache.clear(); }
window.addEventListener('ff:session', forgetPhotos);

/** A round avatar: the photo when there is one, else the first letter. */
export const avatar = (username, name) => html`<span class="sx-photo" data-photo-of="${username}">${String(name || username || '?').trim().charAt(0).toUpperCase()}</span>`;

/** Fill every [data-photo-of] inside root. */
export function fillPhotos(root) {
  root.querySelectorAll('[data-photo-of]').forEach(async (el) => {
    const url = await photoUrl(el.dataset.photoOf);
    if (!el.isConnected) return;
    el.style.backgroundImage = url ? `url("${url}")` : '';
    el.classList.toggle('has-photo', !!url);
  });
}

/** The avatar plus "Add / change photo" and "Remove" buttons. */
export const photoBox = (username, name) => html`<div class="sx-photo-box">${avatar(username, name)}
  <div class="sx-photo-acts"><button type="button" class="btn btn--line" data-photo-pick="${username}">${icon('user')} ${tr('pf.change')}</button>
  <button type="button" class="btn btn--quiet" data-photo-remove="${username}">${tr('pf.remove')}</button></div></div>`;

function square(file, size = 512) {
  return new Promise((ok, bad) => {
    const img = new Image(), u = URL.createObjectURL(file);
    img.onload = () => {
      const s = Math.min(img.naturalWidth, img.naturalHeight), c = document.createElement('canvas');
      c.width = c.height = Math.min(size, s);
      const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
      g.drawImage(img, (img.naturalWidth - s) / 2, (img.naturalHeight - s) / 2, s, s, 0, 0, c.width, c.height);
      URL.revokeObjectURL(u);
      c.toBlob((b) => (b ? ok(b) : bad(new Error(tr('pf.bad')))), 'image/jpeg', 0.88);
    };
    img.onerror = () => { URL.revokeObjectURL(u); bad(new Error(tr('pf.bad'))); };
    img.src = u;
  });
}
/** Ask for a picture and save it as this person's photo. Resolves true when saved. */
export function pickPhoto(username) {
  return new Promise((resolve, reject) => {
    const inp = document.createElement('input');
    inp.type = 'file'; inp.accept = 'image/*';
    inp.onchange = async () => {
      const f = inp.files && inp.files[0];
      if (!f) { resolve(false); return; }
      try {
        const fd = new FormData(); fd.append('file', await square(f), 'photo.jpg');
        await api('/photos/' + encodeURIComponent(username), { method: 'PUT', body: fd });
        await photoUrl(username, true);
        resolve(true);
      } catch (e) { reject(e); }
    };
    inp.click();
  });
}
export async function removePhoto(username) {
  await api('/photos/' + encodeURIComponent(username), { method: 'DELETE' });
  const k = String(username).toLowerCase();
  if (cache.get(k)) URL.revokeObjectURL(cache.get(k));
  cache.set(k, null);
}
