'use client'

import { useCallback, useEffect, useState } from 'react'
import { field } from '@/components/admin/ui'
import { addDays, lastDaysIST, rangeIST, todayIST } from '@/lib/ist-range'

/**
 * The one period picker of the admin figure pages: Today, 7, 30 or 90 India days, or a custom from/to. "7 days" is
 * today and the six India days before it (src/lib/ist-range.ts). The choice is kept in the address (?days= or
 * ?from=&to=), so a link opens the same period; the page is not reloaded.
 */
export interface Period { days?: number; from?: string; to?: string }

const DAY = /^\d{4}-\d{2}-\d{2}$/
const CHOICES = [{ days: 1, label: 'Today' }, { days: 7, label: '7 days' }, { days: 30, label: '30 days' }, { days: 90, label: '90 days' }]

function readUrl(fallback: number): Period {
  if (typeof window === 'undefined') return { days: fallback }
  const q = new URLSearchParams(window.location.search)
  const from = q.get('from') || '', to = q.get('to') || ''
  if (DAY.test(from) && DAY.test(to)) return { from, to }
  const d = Number(q.get('days'))
  return { days: CHOICES.some(c => c.days === d) ? d : fallback }
}

/** The period of a page, kept in the address. `body` is what the figure routes take. */
export function usePeriod(fallbackDays = 7) {
  const [period, setPeriodState] = useState<Period>({ days: fallbackDays })
  const [ready, setReady] = useState(false)
  useEffect(() => { setPeriodState(readUrl(fallbackDays)); setReady(true) }, [fallbackDays])
  const setPeriod = useCallback((p: Period) => {
    setPeriodState(p)
    try {
      const u = new URL(window.location.href)
      u.searchParams.delete('days'); u.searchParams.delete('from'); u.searchParams.delete('to')
      if (p.from && p.to) { u.searchParams.set('from', p.from); u.searchParams.set('to', p.to) } else if (p.days) u.searchParams.set('days', String(p.days))
      window.history.replaceState(null, '', u)
    } catch { /* the address is only a convenience */ }
  }, [])
  const range = period.from && period.to ? rangeIST(period.from, period.to) : lastDaysIST(period.days || fallbackDays)
  return { period, setPeriod, range, ready, body: period.from && period.to ? { from: period.from, to: period.to } : { days: period.days || fallbackDays }, label: periodLabel(period, fallbackDays) }
}

/** "Today", "Last 7 India days", "1 Dec to 14 Dec". */
export function periodLabel(p: Period, fallbackDays = 7): string {
  if (p.from && p.to) {
    const f = (d: string) => `${Number(d.slice(8, 10))} ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][Number(d.slice(5, 7)) - 1]}`
    return p.from === p.to ? f(p.from) : `${f(p.from)} to ${f(p.to)}`
  }
  const d = p.days || fallbackDays
  return d === 1 ? 'Today' : `Last ${d} India days`
}

export default function PeriodPicker({ value, onChange }: { value: Period; onChange: (p: Period) => void }) {
  const custom = !!(value.from && value.to)
  const today = todayIST()
  const [from, setFrom] = useState(value.from || addDays(today, -6))
  const [to, setTo] = useState(value.to || today)
  useEffect(() => { if (value.from) setFrom(value.from); if (value.to) setTo(value.to) }, [value.from, value.to])
  return (
    <div className="flex flex-wrap items-center gap-2" title="Days are India days (IST): a day starts at 00:00 India time.">
      <div role="group" aria-label="Period, in India days" className="inline-flex rounded-lg border border-gray-200 bg-gray-100 p-0.5">
        {CHOICES.map(c => {
          const on = !custom && value.days === c.days
          return (
            <button key={c.days} type="button" aria-pressed={on} onClick={() => onChange({ days: c.days })}
              className={`px-3 py-1.5 text-[13px] rounded-md whitespace-nowrap transition-colors ${on ? 'bg-raised text-gray-900 font-semibold shadow-sm' : 'text-gray-600 hover:text-gray-900'}`}>{c.label}</button>
          )
        })}
      </div>
      <label className="inline-flex items-center gap-1 text-xs text-gray-500">
        <span>From</span>
        <input type="date" value={from} max={to} onChange={e => { setFrom(e.target.value); if (DAY.test(e.target.value) && DAY.test(to)) onChange({ from: e.target.value, to }) }} className={`${field} !w-[136px] !py-1 !text-xs ${custom ? '!border-primary-500' : ''}`} aria-label="From (India day)" />
        <span>to</span>
        <input type="date" value={to} min={from} max={today} onChange={e => { setTo(e.target.value); if (DAY.test(from) && DAY.test(e.target.value)) onChange({ from, to: e.target.value }) }} className={`${field} !w-[136px] !py-1 !text-xs ${custom ? '!border-primary-500' : ''}`} aria-label="To (India day)" />
      </label>
    </div>
  )
}
