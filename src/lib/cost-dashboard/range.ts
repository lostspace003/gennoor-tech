// The periods of the Azure costs page, worked out on the day in India (the owner's day), as plain dates.
// Pure functions: no network, no clock unless one is passed in. Shared by the page and the server.

export type RangePreset = 'this-month' | 'last-month' | 'last-7' | 'last-30' | 'last-90' | 'custom'
export const RANGE_PRESETS: { key: RangePreset; label: string }[] = [
  { key: 'this-month', label: 'This month' },
  { key: 'last-month', label: 'Last month' },
  { key: 'last-7', label: 'Last 7 days' },
  { key: 'last-30', label: 'Last 30 days' },
  { key: 'last-90', label: 'Last 90 days' },
  { key: 'custom', label: 'Custom' },
]

export const DATE_RE = /^\d{4}-\d{2}-\d{2}$/
/** Cost Management answers one question for at most a year. */
export const MAX_DAYS = 366

const IST_MS = 5.5 * 3600 * 1000
const iso = (d: Date) => d.toISOString().slice(0, 10)
const utc = (y: number, m: number, d: number) => new Date(Date.UTC(y, m, d))

/** Today's date in India, as YYYY-MM-DD. */
export function todayIST(now: Date = new Date()): string {
  return iso(new Date(now.getTime() + IST_MS))
}

export function addDays(date: string, n: number): string {
  const d = new Date(`${date}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return iso(d)
}

export function isValidDate(s: string): boolean {
  if (!DATE_RE.test(s)) return false
  const d = new Date(`${s}T00:00:00Z`)
  return !Number.isNaN(d.getTime()) && iso(d) === s
}

/** Days from `from` to `to`, both counted. */
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000) + 1
}

export function monthStart(date: string): string { return `${date.slice(0, 7)}-01` }
export function monthEnd(date: string): string {
  return iso(utc(Number(date.slice(0, 4)), Number(date.slice(5, 7)), 0))
}

/** The first and last day of the calendar month before the one `date` is in. */
export function previousMonth(date: string): { from: string; to: string } {
  const to = addDays(monthStart(date), -1)
  return { from: monthStart(to), to }
}

export interface DateRange { from: string; to: string }

/**
 * The dates a period stands for. "Custom" uses the dates given and checks them: real dates, in order, not in
 * the future, at most a year. Throws an Error with a plain sentence when they do not pass.
 */
export function resolveRange(preset: RangePreset, today: string, custom?: Partial<DateRange>): DateRange {
  switch (preset) {
    case 'this-month': return { from: monthStart(today), to: today }
    case 'last-month': return previousMonth(today)
    case 'last-7': return { from: addDays(today, -6), to: today }
    case 'last-30': return { from: addDays(today, -29), to: today }
    case 'last-90': return { from: addDays(today, -89), to: today }
    case 'custom': {
      const from = custom?.from || '', to = custom?.to || ''
      if (!isValidDate(from) || !isValidDate(to)) throw new Error('Choose a start date and an end date.')
      if (from > to) throw new Error('The start date must be on or before the end date.')
      if (to > today) throw new Error('The end date cannot be in the future.')
      if (daysBetween(from, to) > MAX_DAYS) throw new Error('Choose a period of up to one year.')
      return { from, to }
    }
    default: throw new Error('Unknown period.')
  }
}

export function isPreset(s: string): s is RangePreset {
  return RANGE_PRESETS.some(p => p.key === s)
}
