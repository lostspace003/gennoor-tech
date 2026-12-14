'use client'

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { Download } from 'lucide-react'
import { Section, Tile, btn, small } from '@/components/admin/ui'
import { ADMIN_GLOSSARY as GLOSSARY_BY_NAME } from '@/lib/admin-glossary'
import { isRealUnauthorized } from '@/lib/session-check'
import { AreaChart, BarChart, StackedBar, type Point } from '@/components/admin/charts'

/**
 * Small pieces shared by the pages that were the sixteen tabs of the old dashboard (audit 2026-12-14: one page per
 * job, each with its own address, its own data and its own loading and error state).
 */

const GLOSSARY_LOWER: Record<string, string> = Object.fromEntries(Object.entries(GLOSSARY_BY_NAME).map(([k, v]) => [k.toLowerCase(), v]))
export const glossary = (k: string): string | undefined => GLOSSARY_BY_NAME[k] ?? GLOSSARY_LOWER[k.toLowerCase()]

/**
 * Read one figure route. `error` is set when it fails (the page shows DataError, never a 0); `readAt` is when the
 * answer arrived, for "Live, read 09:28 IST". A 401 sends the person to sign in.
 */
export function useFigures<T>(url: string, body: unknown = undefined, opts: { method?: 'GET' | 'POST'; skip?: boolean; every?: number } = {}) {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [readAt, setReadAt] = useState<string | null>(null)
  const key = JSON.stringify(body ?? null)
  const seq = useRef(0)
  const method = opts.method || (body === undefined ? 'GET' : 'POST')
  const load = useCallback(async () => {
    const mine = ++seq.current
    setLoading(true)
    try {
      const r = await fetch(url, method === 'POST'
        ? { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Gn-Read': '1' }, body: key, cache: 'no-store' }
        : { cache: 'no-store' })
      const text = await r.text().catch(() => '')
      // Only our own "Unauthorized" signs out; a timeout page, a 5xx or a proxy's 401 is an error on the card
      if (isRealUnauthorized(r.status, text)) { window.location.assign(`/admin/login?callbackUrl=${encodeURIComponent(window.location.pathname)}`); return }
      let j: any = null
      try { j = JSON.parse(text) } catch { j = null }
      if (!j && mine === seq.current && r.status >= 500) { setError('The server took too long or restarted. Press Retry, nothing is lost.'); return }
      if (mine !== seq.current) return
      if (!r.ok || !j) { setError((j && (j.error as string)) || `the server answered ${r.status}`); return }
      setData(j as T); setError(''); setReadAt(new Date().toISOString())
    } catch (e) {
      if (mine === seq.current) setError(e instanceof Error ? e.message : 'no answer')
    } finally {
      if (mine === seq.current) setLoading(false)
    }
  }, [url, key, method])
  useEffect(() => { if (!opts.skip) load() }, [load, opts.skip])
  useEffect(() => {
    if (!opts.every || opts.skip) return
    const id = setInterval(load, opts.every)
    return () => clearInterval(id)
  }, [load, opts.every, opts.skip])
  return { data, error, loading, readAt, reload: load, setData }
}

/** A headline figure as the old tabs wrote it; drawn with the one Tile. A figure that is text goes in as the value. */
export function StatCard({ label, value, subtitle, tip, error }: { icon?: unknown; label: string; value: number | null | undefined; color?: string; subtitle?: string; tip?: string; error?: boolean }) {
  return <Tile label={label} info={tip || glossary(label)} value={subtitle || (value ?? 0).toLocaleString()} error={error || value === null} />
}

/** A card with a title: the one Section. */
export function Panel({ title, subtitle, children, action, tip }: { title: string; subtitle?: string; children: ReactNode; action?: ReactNode; tip?: string }) {
  return <Section title={title} description={subtitle} info={tip || glossary(title)} actions={action}>{children}</Section>
}

export function Empty({ text }: { text?: string }) { return <p className="text-gray-500 text-center py-8 text-sm">{text || 'Nothing in this period.'}</p> }

export function ExportButton({ onClick }: { onClick: () => void }) {
  return <button type="button" onClick={onClick} className={`${btn} ${small}`}><Download className="w-3.5 h-3.5" />Download CSV</button>
}

export function downloadCSV(data: Record<string, unknown>[], filename: string) {
  if (data.length === 0) return
  const headers = Object.keys(data[0])
  const rows = [headers.join(','), ...data.map(row => headers.map(h => { const v = String(row[h] ?? ''); return /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v }).join(','))]
  const url = URL.createObjectURL(new Blob([rows.join('\n')], { type: 'text/csv' }))
  const a = document.createElement('a'); a.href = url; a.download = `${filename}.csv`; a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function formatBytes(bytes: number): string {
  if (!bytes) return '0 B'
  const k = 1024, sizes = ['B', 'KB', 'MB', 'GB']
  const i = Math.min(sizes.length - 1, Math.floor(Math.log(bytes) / Math.log(k)))
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`
}

export function StatusBadge({ status }: { status: string }) {
  const s = status?.toLowerCase() || 'unknown'
  const tone = s === 'completed' ? 'bg-emerald-50 text-emerald-700' : s === 'pending' || s === 'submitted' ? 'bg-amber-50 text-amber-800' : s === 'error' || s === 'failed' ? 'bg-red-50 text-red-700' : 'bg-gray-100 text-gray-600'
  return <span className={`px-2 py-0.5 rounded-full text-xs font-medium capitalize whitespace-nowrap ${tone}`}>{status || 'unknown'}</span>
}

// The old tabs' chart names, drawn with the one chart kit (palette colours; the `color` they passed is ignored)
export function BarChartComponent({ data }: { data: Point[]; dataKey?: string; color?: string }) { return <BarChart data={data} /> }
export function AreaChartComponent({ data }: { data: Point[]; color?: string }) { return <AreaChart data={data} /> }
export function PieChartComponent({ data }: { data: Point[] }) { return <StackedBar data={data} /> }

/** "14 Dec 2026" for a date in India time. */
export function istDate(iso: string | undefined | null): string {
  const t = Date.parse(String(iso || ''))
  return Number.isFinite(t) ? new Date(t).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' }) : '-'
}
/** "14 Dec 2026, 09:28" in India time. */
export function istDateTime(iso: string | undefined | null): string {
  const t = Date.parse(String(iso || ''))
  return Number.isFinite(t) ? new Date(t).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Kolkata' }) : '-'
}
