// Employees' working hours: the Admin sets, for each employee, the hours (and days) they may use
// the system. Outside them the employee can't log in, and an open session stops working.
// Times are Egypt time (Africa/Cairo), whatever the server's own clock zone is.

const ZONE = 'Africa/Cairo';
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6]; // 0 = Sunday … 6 = Saturday

/**
 * The working hours from the Staff form: { from: 'HH:MM', to: 'HH:MM', days: [0..6] }.
 * Returns { hours } (null = no limit) or { error }.
 */
function normalizeWorkHours(input) {
  if (input == null || input === '') return { hours: null };
  const from = String(input.from || '').trim();
  const to = String(input.to || '').trim();
  const days = Array.isArray(input.days)
    ? [...new Set(input.days.map(Number).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))].sort()
    : ALL_DAYS;
  if (!from && !to && days.length === 7) return { hours: null }; // nothing set: any time
  if (!from || !to) return { error: 'Enter both the start and the end of the working hours.' };
  if (!TIME.test(from) || !TIME.test(to)) return { error: 'Enter the working hours as times.' };
  if (from === to) return { error: 'The working hours start and end at the same time.' };
  if (!days.length) return { error: 'Choose at least one working day.' };
  return { hours: { from, to, days } };
}

/** Day of week (0–6) and minutes since midnight, in Egypt time. */
function cairoNow(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: ZONE, weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(date);
  const get = (t) => (parts.find((p) => p.type === t) || {}).value;
  const day = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(get('weekday'));
  return { day, minutes: Number(get('hour')) * 60 + Number(get('minute')) };
}

const toMin = (hhmm) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));

/**
 * Is the employee inside their working hours now? No hours set = always.
 * Hours past midnight (e.g. 22:00 → 06:00) count from the day the shift starts.
 */
function isWorkingNow(hours, date = new Date()) {
  if (!hours || !hours.from || !hours.to) return true;
  const days = Array.isArray(hours.days) && hours.days.length ? hours.days : ALL_DAYS;
  const { day, minutes } = cairoNow(date);
  const from = toMin(hours.from), to = toMin(hours.to);
  if (from < to) return days.includes(day) && minutes >= from && minutes < to;
  // Overnight shift: the evening part belongs to today, the early-morning part to yesterday's shift.
  if (minutes >= from) return days.includes(day);
  if (minutes < to) return days.includes((day + 6) % 7);
  return false;
}

/** Inside working hours, or inside extra time a manager or owner gave (extraUntil). */
const onDuty = (hours, extraUntil, date = new Date()) => isWorkingNow(hours, date) || (!!extraUntil && new Date(extraUntil) > date);

/** The message an employee sees outside their hours. */
function offHoursMessage(hours) {
  return `Your working hours are ${hours.from} to ${hours.to} (Egypt time). You can use the system again then.`;
}

module.exports = { normalizeWorkHours, isWorkingNow, onDuty, offHoursMessage, cairoNow };
