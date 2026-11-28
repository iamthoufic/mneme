// All scheduling happens on local calendar days, stored as "YYYY-MM-DD" keys.
// Keys sort correctly as strings and never drift with time zones.

export type DayKey = string;

const pad = (n: number) => String(n).padStart(2, "0");

export function toKey(d: Date): DayKey {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function fromKey(key: DayKey): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function todayKey(now = new Date()): DayKey {
  return toKey(now);
}

export function addDays(key: DayKey, days: number): DayKey {
  const d = fromKey(key);
  d.setDate(d.getDate() + days);
  return toKey(d);
}

/** Whole days from a to b (b - a). */
export function diffDays(a: DayKey, b: DayKey): number {
  const ms = Date.UTC(...ymd(b)) - Date.UTC(...ymd(a));
  return Math.round(ms / 86_400_000);
}

function ymd(key: DayKey): [number, number, number] {
  const [y, m, d] = key.split("-").map(Number);
  return [y, m - 1, d];
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const MON = MONTHS.map((m) => m.slice(0, 3));
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export function fmtLong(key: DayKey): string {
  const d = fromKey(key);
  return `${DAYS[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

export function fmtShort(key: DayKey, withYear = false): string {
  const d = fromKey(key);
  const base = `${d.getDate()} ${MON[d.getMonth()]}`;
  return withYear ? `${base} ${d.getFullYear()}` : base;
}

export function fmtMonth(year: number, month: number): string {
  return `${MONTHS[month]} ${year}`;
}

export function weekday(key: DayKey, short = true): string {
  const n = DAYS[fromKey(key).getDay()];
  return short ? n.slice(0, 3) : n;
}

/**
 * Days to show for a month grid, starting on Sunday. Only as many weeks as the
 * month needs: the last row is padded with the first few days of next month, never a whole extra row.
 */
export function monthGrid(year: number, month: number): DayKey[] {
  const first = new Date(year, month, 1);
  const days = new Date(year, month + 1, 0).getDate();
  const weeks = Math.ceil((first.getDay() + days) / 7);
  const start = addDays(toKey(first), -first.getDay());
  return Array.from({ length: weeks * 7 }, (_, i) => addDays(start, i));
}

/** Sunday-start week containing the day. */
export function weekOf(key: DayKey): DayKey[] {
  const start = addDays(key, -fromKey(key).getDay());
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

export const MONTH_SHORT = MON;

/** "today", "tomorrow", "in 3 days", "2 days ago" */
export function relative(key: DayKey, today: DayKey): string {
  const n = diffDays(today, key);
  if (n === 0) return "today";
  if (n === 1) return "tomorrow";
  if (n === -1) return "yesterday";
  if (n > 1) return `in ${n} days`;
  return `${-n} days ago`;
}
