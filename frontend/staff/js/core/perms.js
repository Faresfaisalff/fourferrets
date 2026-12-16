// What this employee may see and do (docs/designs/staff-rebuild.md 5.1 and 8.1 item 2).
// The server decides (GET /api/permissions/me) and also hides fields it doesn't send; these checks only
// decide what the screen offers. Same rules as the first dashboard (frontend/staff/js/app.js@before-staff-switch 1952-1960, 626-631).
import { api } from '../../../js/core/api.js';
import { getUser } from '../../../js/core/session.js';

let p = { read: false, add: false, edit: 'none', sections: [] };

export async function loadPerms() {
  const u = getUser();
  if (!u || u.role === 'client') return p;
  p = (await api('/permissions/me')).contracts || p; // a failure is thrown: the shell shows it
  return p;
}
export const perms = () => p;
export const isAdmin = () => getUser()?.role === 'admin';
/** One of the Admin-given powers (always yes for the Admin). */
export const can = (power) => isAdmin() || !!p[power];
export const canSeeContracts = () => isAdmin() || p.read || p.add || p.edit !== 'none' || p.import || p.summary;
export const canAddContracts = () => isAdmin() || !!p.add;
export const canEditAll = () => isAdmin() || p.edit === 'all';
export const canReadPart = (part) => isAdmin() || (p.sections || []).includes(part);
export const bookingAlertsOn = () => can('bookingAlerts');

/* The dashboard's sections: address, icon, text, who sees it, which alert counters belong to it.
   `old` is the first dashboard's tab name (saved views, docs). Order = the side menu's order. */
export const SECTIONS = [
  { key: 'today', path: '/', icon: 'home', label: 'sx.today', show: () => true },
  { key: 'contracts', path: '/contracts', icon: 'note', label: 'admin.tabContracts', show: canSeeContracts, old: 'contracts' },
  { key: 'bookings', path: '/bookings', icon: 'ticket', label: 'admin.tabReservations', old: 'reservations', alerts: ['bookings', 'discounts'],
    show: () => ['reserve', 'payment', 'bookings', 'approve', 'bookingAlerts', 'approveDiscount', 'prices'].some(can) },
  { key: 'trips', path: '/trips', icon: 'calendar', label: 'admin.tabSchedule', show: () => can('schedule'), old: 'schedule', alerts: ['placeRequests'] },
  { key: 'followup', path: '/follow-up', icon: 'bus', label: 'tl.tab', show: () => can('schedule') || can('tripUpdates'), old: 'triplive' },
  { key: 'clients', path: '/clients', icon: 'users', label: 'admin.tabClients', show: () => can('clients'), old: 'clients' },
  { key: 'chat', path: '/chat', icon: 'chat', label: 'support.conversations', show: () => can('chat'), old: 'chat', alerts: ['chat'] },
  { key: 'inbox', path: '/inbox', icon: 'mail', label: 'admin.tabInbox', show: () => can('inbox'), old: 'inbox', alerts: ['inbox', 'contractRequests'] },
  { key: 'hajj', path: '/hajj', icon: 'landmark', label: 'hj.tab', show: () => can('hajj') || can('payment') || can('hajjSeasons'), old: 'hajj', alerts: ['hajj'] },
  { key: 'collection', path: '/collection', icon: 'note', label: 'cs.tab', show: () => can('installments') || can('reports') || can('editSheets') },
  { key: 'reports', path: '/reports', icon: 'chart', label: 'rp.tab', show: () => can('reports'), old: 'reports' },
  { key: 'offers', path: '/offers', icon: 'tag', label: 'admin.tabOffers', show: () => can('offers'), old: 'offers' },
  { key: 'staff', path: '/staff', icon: 'idcard', label: 'admin.tabStaff', show: () => isAdmin() || can('backups'), old: 'staff' },
  { key: 'guide', path: '/guide', icon: 'map', label: 'gd.title', show: () => true }
];
/** The sections this employee may open (Today and the guide are for everyone). */
export const mySections = () => SECTIONS.filter((s) => s.show());
/** Has the Admin given this employee anything at all? */
export const hasAnyAccess = () => SECTIONS.some((s) => s.key !== 'today' && s.key !== 'guide' && s.show());
/** The section an address belongs to ('/contracts/123' → contracts). */
export const sectionOf = (path) => SECTIONS.find((s) => s.path !== '/' && (path === s.path || path.startsWith(s.path + '/'))) || SECTIONS[0];
