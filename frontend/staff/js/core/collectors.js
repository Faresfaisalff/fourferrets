// Collectors: employees the Admin marked "Collector". A contract saves the collector's name (reports group by
// it); a name saved before stays in the list, marked as an old name. Same rules as frontend/staff/js/app.js@before-staff-switch 8315.
import { html } from '../../../js/core/html.js';
import { api } from '../../../js/core/api.js';
import { tr } from '../../../js/core/i18n.js';

let list = [];
let loading = null;
export async function loadCollectors(fresh = false) {
  if (!loading || fresh) loading = api('/contracts/collectors').then((r) => { list = r || []; return list; }).catch(() => list);
  return loading;
}
export const collectors = () => list;

/** <option>s for a Collector select, keeping the current name (even if it's not in the list any more). */
export function collectorOptions(current, { anyLabel } = {}) {
  const names = list.map((x) => x.name);
  const cur = String(current || '').trim();
  const opts = [...names];
  if (cur && !names.includes(cur)) opts.push(cur);
  return html`<option value="">${anyLabel || tr(list.length ? 'coll.choose' : 'coll.none')}</option>
    ${opts.map((n) => html`<option value="${n}" ${n === cur ? html`selected` : ''}>${n}${names.includes(n) ? '' : ` (${tr('coll.old')})`}</option>`)}`;
}
