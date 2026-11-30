// Dates are ISO strings: days "2027-03-18", months "2027-03". All calculations are in the phone's local calendar.

export const INCEPTION_MONTH = '2027-01';
export const INCEPTION_DATE = '2027-01-01';

const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const pad = (n: number) => String(n).padStart(2, '0');

export function isoDate(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function parseDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0);
}

export function monthOf(isoDay: string): string { return isoDay.slice(0, 7); }
export function yearOf(isoDayOrMonth: string): number { return Number(isoDayOrMonth.slice(0, 4)); }
export function monthIndex(month: string): number { return Number(month.slice(5, 7)) - 1; }

export function daysInMonth(month: string): number {
  const y = yearOf(month); const m = monthIndex(month);
  return new Date(y, m + 1, 0).getDate();
}

export function addMonths(month: string, n: number): string {
  const y = yearOf(month); const m = monthIndex(month) + n;
  const d = new Date(y, m, 1);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
}

export function addDays(isoDay: string, n: number): string {
  const d = parseDate(isoDay); d.setDate(d.getDate() + n); return isoDate(d);
}

export function compareMonth(a: string, b: string): number { return a < b ? -1 : a > b ? 1 : 0; }

export function monthsOfYear(year: number): string[] {
  return Array.from({ length: 12 }, (_, i) => `${year}-${pad(i + 1)}`);
}

export function monthsBetween(from: string, to: string): string[] {
  const out: string[] = []; let m = from;
  while (m <= to) { out.push(m); m = addMonths(m, 1); }
  return out;
}

export function dayOfMonth(isoDay: string): number { return Number(isoDay.slice(8, 10)); }

export function dayInMonth(month: string, day: number): string {
  return `${month}-${pad(Math.min(Math.max(1, day), daysInMonth(month)))}`;
}

export function monthName(month: string): string { return `${MONTH_NAMES[monthIndex(month)]} ${yearOf(month)}`; }
export function monthLong(month: string): string { return MONTH_NAMES[monthIndex(month)]; }
export function monthShort(month: string): string { return MONTH_SHORT[monthIndex(month)]; }
export function monthShortYear(month: string): string { return `${MONTH_SHORT[monthIndex(month)]} ${yearOf(month)}`; }

export function dayLabel(isoDay: string): string {
  const d = parseDate(isoDay);
  return `${DAY_SHORT[d.getDay()]} ${d.getDate()} ${MONTH_SHORT[d.getMonth()]}`;
}
export function dateLong(isoDay: string): string {
  const d = parseDate(isoDay);
  return `${d.getDate()} ${MONTH_SHORT[d.getMonth()]} ${d.getFullYear()}`;
}
export function dayShort(isoDay: string): string {
  const d = parseDate(isoDay);
  return `${d.getDate()} ${MONTH_SHORT[d.getMonth()]}`;
}

/** Days between two ISO days (b - a). */
export function daysBetween(a: string, b: string): number {
  return Math.round((parseDate(b).getTime() - parseDate(a).getTime()) / 86400000);
}

/** Weeks run Monday to Sunday; the first and last weeks of a year are partial. */
export interface Week { start: string; end: string; days: string[]; }
export function weeksOfYear(year: number): Week[] {
  const weeks: Week[] = [];
  let cur: string[] = [];
  let d = `${year}-01-01`;
  while (yearOf(d) === year) {
    cur.push(d);
    const dow = parseDate(d).getDay();
    if (dow === 0 || d === `${year}-12-31`) { weeks.push({ start: cur[0], end: cur[cur.length - 1], days: cur }); cur = []; }
    d = addDays(d, 1);
  }
  return weeks;
}

/** ISO-8601 week label used for weekly backups, e.g. 2027-W11. */
export function isoWeekKey(isoDay: string): string {
  const d = parseDate(isoDay);
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((t.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${t.getUTCFullYear()}-W${pad(week)}`;
}

export function nowIso(): string { return new Date().toISOString(); }
