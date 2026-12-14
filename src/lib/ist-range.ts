/**
 * India days for every figure in the admin centre (audit 2026-12-14, fix 1).
 *
 * The business runs on India time, so a "day" on any admin page is an India calendar day (IST, UTC+5:30,
 * no daylight saving), "Today" starts at 00:00 IST, and "7 days" is exactly seven India days: today and
 * the six before it. Every route and every chart takes its days from here; nothing cuts at UTC midnight
 * (05:30 IST) or at the browser's midnight any more.
 *
 * Plain functions, no imports: the server routes and the pages in the browser share the same file.
 */

export const IST_OFFSET_MS = 5.5 * 3_600_000
const DAY_MS = 86_400_000
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/

/** An inclusive range of India days, both written YYYY-MM-DD. */
export interface IstRange {
  from: string
  to: string
  /** The first moment of `from` (00:00 IST), as a UTC ISO time. */
  startIso: string
  /** The first moment AFTER `to` (00:00 IST of the next day), as a UTC ISO time: compare with `<`. */
  endIso: string
  /** How many India days the range covers. */
  days: number
}

/** The India calendar day a moment falls on, YYYY-MM-DD ('' when it is not a date). */
export function dayOf(when: unknown): string {
  const t = when instanceof Date ? when.getTime() : typeof when === 'number' ? when : Date.parse(String(when ?? ''))
  return Number.isFinite(t) ? new Date(t + IST_OFFSET_MS).toISOString().slice(0, 10) : ''
}

/** The India hour (0-23) a moment falls in, or -1 when it is not a date. */
export function istHour(when: unknown): number {
  const t = when instanceof Date ? when.getTime() : typeof when === 'number' ? when : Date.parse(String(when ?? ''))
  return Number.isFinite(t) ? new Date(t + IST_OFFSET_MS).getUTCHours() : -1
}

/** Today in India, YYYY-MM-DD. */
export function todayIST(now: number = Date.now()): string {
  return dayOf(now)
}

/** A day (YYYY-MM-DD) moved by n days. */
export function addDays(day: string, n: number): string {
  const d = new Date(`${day}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

/** 00:00 IST of a day, in milliseconds since 1970. */
export function istStartMs(day: string): number {
  return Date.parse(`${day}T00:00:00Z`) - IST_OFFSET_MS
}

/** Every day from `from` to `to`, both included. */
export function daysBetween(from: string, to: string): string[] {
  const out: string[] = []
  if (!DAY_RE.test(from) || !DAY_RE.test(to) || from > to) return out
  for (let d = from; d <= to && out.length < 3700; d = addDays(d, 1)) out.push(d)
  return out
}

/** The range from `from` to `to` (India days, both included). Bad or reversed days fall back to today. */
export function rangeIST(from: string, to: string, now: number = Date.now()): IstRange {
  const today = todayIST(now)
  let f = DAY_RE.test(from) ? from : today
  let t = DAY_RE.test(to) ? to : today
  if (f > t) [f, t] = [t, f]
  return {
    from: f,
    to: t,
    startIso: new Date(istStartMs(f)).toISOString(),
    endIso: new Date(istStartMs(addDays(t, 1))).toISOString(),
    days: Math.round((istStartMs(addDays(t, 1)) - istStartMs(f)) / DAY_MS),
  }
}

/**
 * The last n India days, today included: lastDaysIST(1) is today, lastDaysIST(7) is today and the six days
 * before it (seven days, not eight).
 */
export function lastDaysIST(n: number, now: number = Date.now()): IstRange {
  const days = Math.max(1, Math.min(3650, Math.floor(Number(n) || 1)))
  const to = todayIST(now)
  return rangeIST(addDays(to, -(days - 1)), to, now)
}

/** The range of the same length just before this one, for "change vs the previous period". */
export function previousRange(r: IstRange): IstRange {
  return rangeIST(addDays(r.from, -r.days), addDays(r.from, -1))
}

/** Is a moment inside the range? */
export function inRange(when: unknown, r: Pick<IstRange, 'from' | 'to'>): boolean {
  const d = dayOf(when)
  return !!d && d >= r.from && d <= r.to
}

/**
 * The UTC calendar dates a range touches, for tables partitioned by UTC date (PageViews, EmailLogs): read
 * these partitions, then keep the rows whose own time falls inside the range with `inRange`.
 */
export function utcPartitions(r: Pick<IstRange, 'startIso' | 'endIso'>): { first: string; last: string } {
  return { first: r.startIso.slice(0, 10), last: new Date(Date.parse(r.endIso) - 1).toISOString().slice(0, 10) }
}

/** Parse a period sent by a page: ?days=7, or ?from=YYYY-MM-DD&to=YYYY-MM-DD. Defaults to the last 7 India days. */
export function rangeFromParams(p: { get(k: string): string | null } | Record<string, unknown>, fallbackDays = 7, now: number = Date.now()): IstRange {
  const get = (k: string) => (typeof (p as { get?: unknown }).get === 'function' ? (p as { get(k: string): string | null }).get(k) : (p as Record<string, unknown>)[k])
  const from = String(get('from') ?? '')
  const to = String(get('to') ?? '')
  if (DAY_RE.test(from) && DAY_RE.test(to)) return rangeIST(from, to, now)
  const days = Number(get('days') ?? get('period'))
  return lastDaysIST(Number.isFinite(days) && days > 0 ? days : fallbackDays, now)
}

/** "14 Dec 09:28" in India time, for tables and "as of" lines. */
export function istStamp(when: unknown): string {
  const t = when instanceof Date ? when.getTime() : typeof when === 'number' ? when : Date.parse(String(when ?? ''))
  if (!Number.isFinite(t)) return ''
  const d = new Date(t + IST_OFFSET_MS)
  const mon = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getUTCMonth()]
  return `${d.getUTCDate()} ${mon} ${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`
}

/** "09:28 IST", for "Live, read 09:28 IST". */
export function istClock(when: unknown): string {
  const s = istStamp(when)
  return s ? `${s.split(' ').pop()} IST` : ''
}
