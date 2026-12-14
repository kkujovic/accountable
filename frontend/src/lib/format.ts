// Formatting for money, percentages, dates and times (G7, Concern 13, Concern 15).

const dollars = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const LONG_MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** Whole dollars from cents: `$125,000`. With `usd`, large totals add the code: `$125,000 USD`. */
export function money(cents: number, opts: { usd?: boolean } = {}): string {
  const whole = Math.round(cents / 100);
  const sign = whole < 0 ? "−" : "";
  const text = `${sign}$${dollars.format(Math.abs(whole))}`;
  return opts.usd ? `${text} USD` : text;
}

/** Short money for chart labels: `$182k`, `$1.42M`. */
export function moneyShort(
  cents: number,
  { oneDecimal = false }: { oneDecimal?: boolean } = {},
): string {
  const d = Math.round(cents / 100);
  if (Math.abs(d) >= 1_000_000) return `$${(d / 1_000_000).toFixed(2).replace(/\.?0+$/, "")}M`;
  if (Math.abs(d) >= 10_000 && !oneDecimal) return `$${Math.round(d / 1000)}k`;
  if (Math.abs(d) >= 1_000) return `$${(d / 1000).toFixed(1).replace(/\.0$/, "")}k`;
  return `$${d}`;
}

export function percent(n: number | null | undefined): string {
  return n == null ? "—" : `${Math.round(n)}%`;
}

/** Dollars typed in a form, to cents. */
export function toCents(dollarsValue: number): number {
  return Math.round(dollarsValue * 100);
}

// ---------------------------------------------------------------- plain dates (YYYY-MM-DD)

/** A plain date as a local Date at midnight, so it never shifts a day in any time zone. */
export function parsePlainDate(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function toPlainDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function todayPlain(now: Date = new Date()): string {
  return toPlainDate(now);
}

export function addDays(iso: string, days: number): string {
  const d = parsePlainDate(iso);
  d.setDate(d.getDate() + days);
  return toPlainDate(d);
}

/** Whole days from `from` to `to` (plain dates). */
export function daysBetween(from: string, to: string): number {
  return Math.round((parsePlainDate(to).getTime() - parsePlainDate(from).getTime()) / 86_400_000);
}

/** `15 Feb` */
export function shortDate(iso: string): string {
  const d = parsePlainDate(iso);
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

/** `15 Feb 2027` */
export function plainDate(iso: string): string {
  const d = parsePlainDate(iso);
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

/** `Friday, 11 December` */
export function longDay(iso: string): string {
  const d = parsePlainDate(iso);
  return `${WEEKDAYS[d.getDay()]}, ${d.getDate()} ${LONG_MONTHS[d.getMonth()]}`;
}

/** `2026-11` → `Nov` (or `November` with long). */
export function monthName(yyyymm: string, long = false): string {
  const m = Number(yyyymm.split("-")[1]) - 1;
  return long ? LONG_MONTHS[m] : MONTHS[m];
}

export function calendarTile(iso: string): { day: string; month: string } {
  const d = parsePlainDate(iso);
  return { day: String(d.getDate()), month: MONTHS[d.getMonth()] };
}

// ---------------------------------------------------------------- times (UTC, shown local)

/** A UTC time in local time: `11 Dec 2026, 14:05`. */
export function localTime(isoUtc: string): string {
  const d = new Date(isoUtc);
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}, ${hh}:${mm}`;
}

/** For `<input type="datetime-local">`: local `YYYY-MM-DDTHH:mm`. */
export function toLocalInput(date: Date): string {
  const hh = String(date.getHours()).padStart(2, "0");
  const mm = String(date.getMinutes()).padStart(2, "0");
  return `${toPlainDate(date)}T${hh}:${mm}`;
}

export function fromLocalInput(value: string): Date {
  return new Date(value); // a string without a zone is read as local time
}

/** `just now`, `5 minutes ago`, `2 hours ago`, `Yesterday`, `3 days ago`, then the date. */
export function timeAgo(isoUtc: string, now: Date = new Date()): string {
  const then = new Date(isoUtc);
  const seconds = Math.max(0, (now.getTime() - then.getTime()) / 1000);
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return minutes === 1 ? "1 minute ago" : `${minutes} minutes ago`;
  const days = daysBetween(toPlainDate(then), toPlainDate(now));
  if (days === 0) {
    const hours = Math.floor(minutes / 60);
    return hours === 1 ? "1 hour ago" : `${hours} hours ago`;
  }
  if (days === 1) return "Yesterday";
  if (days < 30) return `${days} days ago`;
  return plainDate(toPlainDate(then));
}

export function lateLabel(days: number): string {
  return days === 1 ? "Late by 1 day" : `Late by ${days} days`;
}

/** A follow-up's date relative to today: `Overdue · 5 days`, `Today`, `Tomorrow`, `In 4 days`. */
export function dueLabel(daysFromToday: number): string {
  if (daysFromToday < 0) {
    const n = -daysFromToday;
    return `Overdue · ${n} ${n === 1 ? "day" : "days"}`;
  }
  if (daysFromToday === 0) return "Today";
  if (daysFromToday === 1) return "Tomorrow";
  return `In ${daysFromToday} days`;
}

export function initials(name: string | null | undefined): string {
  if (!name) return "";
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");
}

export function plural(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`;
}
