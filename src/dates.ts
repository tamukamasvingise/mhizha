// Plain dates ('2026-11-27'), the one dates module: accounting dates, the
// Start date, dates work finished, follow-ups and notes, and how they are
// shown. The Business's day is the day in Africa/Harare, two hours ahead of
// UTC all year, whatever time zone the phone is set to; only the phone's
// calendar picker works in the phone's own day (plainDate, dateOf).

export type PlainDate = string;

export const TIME_ZONE = "Africa/Harare";
const HARARE_OFFSET_MS = 2 * 60 * 60 * 1000;

export const MONTHS = [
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
] as const;

/** Today in Harare: the Business's day, whatever time zone the phone is set to. */
export const today = () => todayAt(Date.now());

/** The date in Harare at `ms` (milliseconds since 1970, UTC). */
export function todayAt(ms: number): PlainDate {
  return new Date(ms + HARARE_OFFSET_MS).toISOString().slice(0, 10);
}

function parts(date: PlainDate): [number, number, number] {
  const [y, m, d] = date.split("-").map(Number);
  return [y!, m!, d!];
}

function fromUtc(t: Date): PlainDate {
  return t.toISOString().slice(0, 10);
}

/** "26 November 2026". */
export function longDate(date: PlainDate): string {
  const [y, m, d] = parts(date);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

/** "26 Nov 2026". */
export function shortDate(date: PlainDate): string {
  const [y, m, d] = parts(date);
  return `${d} ${MONTHS[m - 1]!.slice(0, 3)} ${y}`;
}

/** The date typed as day, month and year, or null if there is no such day. */
export function dateFromParts(
  day: string,
  month: string,
  year: string,
): PlainDate | null {
  if (
    !/^\d{1,2}$/.test(day.trim()) ||
    !/^\d{1,2}$/.test(month.trim()) ||
    !/^\d{4}$/.test(year.trim())
  )
    return null;
  const [d, m, y] = [Number(day), Number(month), Number(year)];
  const t = new Date(Date.UTC(y, m - 1, d));
  if (
    t.getUTCFullYear() !== y ||
    t.getUTCMonth() !== m - 1 ||
    t.getUTCDate() !== d
  )
    return null;
  return fromUtc(t);
}

/** The date `n` months later, on the same day of the month (for the 1st of a month). */
export function addMonths(date: PlainDate, n: number): PlainDate {
  const [y, m, d] = parts(date);
  return fromUtc(new Date(Date.UTC(y, m - 1 + n, d)));
}

/** The day before. */
export function dayBefore(date: PlainDate): PlainDate {
  const [y, m, d] = parts(date);
  return fromUtc(new Date(Date.UTC(y, m - 1, d - 1)));
}

/** The 1st of the date's month. */
export function monthStart(date: PlainDate): PlainDate {
  return `${date.slice(0, 7)}-01`;
}

/** "27 November 2026, 14:00": a recorded time (UTC, ISO 8601) shown in Harare. */
export function longDateTime(iso: string): string {
  const t = new Date(Date.parse(iso) + HARARE_OFFSET_MS).toISOString();
  return `${longDate(t.slice(0, 10))}, ${t.slice(11, 16)}`;
}

/** The date `n` days later (earlier when `n` is negative). */
export function addDays(date: PlainDate, n: number): PlainDate {
  const [y, m, d] = parts(date);
  return fromUtc(new Date(Date.UTC(y, m - 1, d + n)));
}

/** Whole days from `a` to `b`. */
export function daysBetween(a: PlainDate, b: PlainDate): number {
  const [y1, m1, d1] = parts(a);
  const [y2, m2, d2] = parts(b);
  return Math.round(
    (Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86_400_000,
  );
}

const pad = (n: number) => String(n).padStart(2, "0");

/** The day picked on the phone's calendar (a local Date) as YYYY-MM-DD. */
export function plainDate(d: Date): PlainDate {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** A plain date as a local Date at midnight, for the phone's calendar picker. */
export function dateOf(plain: PlainDate): Date {
  const [y, m, d] = parts(plain);
  return new Date(y, m - 1, d);
}
