'use client'

import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react'
import InfoTip from '@/components/admin/InfoTip'

/**
 * The admin centre's own kit: one page frame, one header, one way to say what happened, one set of buttons,
 * fields, cards, tabs, tiles and empty and loading states. Every admin page builds from these, so the pages
 * read as one place and a change of look is made once, here (docs/DESIGN.md, section 9).
 *
 * Every colour is written by name, so the dark look follows by itself. A solid button with white words uses a
 * fill that src/styles/stage.css keeps strong in the dark look (primary, emerald, red): never gray-800/900 with
 * a gray hover, which turns pale in the dark look.
 */

// ── Class names for the plain elements, for places where a component would be in the way ──────────────

/** A quiet button: an outline on the card colour. The usual button. */
export const btn = 'inline-flex items-center justify-center gap-1.5 h-9 px-3.5 text-[13px] font-medium rounded-lg border border-gray-200 bg-raised text-gray-800 hover:border-gray-400 hover:text-gray-900 disabled:opacity-40 disabled:pointer-events-none transition-colors whitespace-nowrap'
/** The one main action of a page or a card. */
export const btnPrimary = 'inline-flex items-center justify-center gap-1.5 h-9 px-3.5 text-[13px] font-semibold rounded-lg bg-primary-600 text-white hover:bg-primary-700 disabled:opacity-40 disabled:pointer-events-none transition-colors whitespace-nowrap'
/** A step that cannot be taken back. */
export const btnDanger = 'inline-flex items-center justify-center gap-1.5 h-9 px-3.5 text-[13px] font-semibold rounded-lg bg-red-600 text-white hover:bg-red-700 disabled:opacity-40 disabled:pointer-events-none transition-colors whitespace-nowrap'
/** A button with no edge, for small acts inside a row (Edit, Copy, Hide). */
export const btnGhost = 'inline-flex items-center justify-center gap-1.5 h-8 px-2.5 text-[13px] font-medium rounded-lg text-gray-600 hover:bg-gray-100 hover:text-gray-900 disabled:opacity-40 disabled:pointer-events-none transition-colors whitespace-nowrap'
/** The smaller size of any button above: add after it. */
export const small = '!h-8 !px-2.5 !text-xs'

/** A text field, a select or a text area. */
export const field = 'w-full text-sm rounded-lg border border-gray-200 bg-raised text-gray-900 px-3 py-2 placeholder:text-gray-400 focus:outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100 disabled:opacity-60'
/** The small words over a field. */
export const label = 'block text-xs font-medium text-gray-600 mb-1'
/** A card: a raised panel with a hairline edge. */
export const card = 'rounded-xl border border-gray-200 bg-raised'

// ── The page ─────────────────────────────────────────────────────────────────────────────────────────

/**
 * Every admin page: the same margins, the same header (title, one line on what the page is for, the page's
 * own buttons on the right), then the page. `width="form"` keeps a page that is one form at a readable width;
 * `fill` gives a workspace the whole height, for pages whose panes scroll on their own.
 */
export function AdminPage({ title, description, info, meta, asOf, lag, actions, width = 'full', fill, children }: {
  title: ReactNode
  /** For a page of figures: when they were read ("Live, read 09:28 IST"). */
  asOf?: string | number | Date | null
  /** With asOf: how far behind the source itself is ("Azure bills lag up to a day"). */
  lag?: string
  description?: ReactNode
  /** A longer explanation, behind the small (i) beside the title. */
  info?: string
  /** A small line under the description: counts, when it was last read. */
  meta?: ReactNode
  actions?: ReactNode
  width?: 'full' | 'form'
  fill?: boolean
  children: ReactNode
}) {
  return (
    <div className={`w-full px-4 py-4 sm:px-5 lg:px-6 lg:py-5 ${width === 'form' ? 'max-w-4xl' : ''} ${fill ? 'h-full flex flex-col' : ''}`}>
      <PageHeader title={title} description={description} info={info} meta={asOf ? <>{meta}<AsOf at={asOf} lag={lag} /></> : meta} actions={actions} />
      {fill ? <div className="flex-1 min-h-0 flex flex-col">{children}</div> : children}
    </div>
  )
}

export function PageHeader({ title, description, info, meta, actions }: { title: ReactNode; description?: ReactNode; info?: string; meta?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="shrink-0 flex flex-wrap items-start justify-between gap-x-4 gap-y-3 mb-4 lg:mb-5">
      <div className="min-w-0 max-w-3xl">
        <h1 className="text-[20px] leading-7 font-semibold tracking-tight text-gray-900">{title}{info && <InfoTip text={info} />}</h1>
        {description && <p className="mt-0.5 text-[13px] leading-5 text-gray-500">{description}</p>}
        {meta && <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-500">{meta}</div>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  )
}

// ── Saying what happened ─────────────────────────────────────────────────────────────────────────────

const TONE = {
  error: { box: 'bg-red-50 border-red-200 text-red-800', Icon: XCircle, icon: 'text-red-600' },
  success: { box: 'bg-emerald-50 border-emerald-200 text-emerald-800', Icon: CheckCircle2, icon: 'text-emerald-600' },
  warning: { box: 'bg-amber-50 border-amber-200 text-amber-900', Icon: AlertTriangle, icon: 'text-amber-600' },
  info: { box: 'bg-gray-50 border-gray-200 text-gray-700', Icon: Info, icon: 'text-gray-500' },
} as const
export type Tone = keyof typeof TONE

/** One line that says what happened or what is wrong. Nothing when there is nothing to say. */
export function Notice({ tone = 'info', children, onClose, className = '' }: { tone?: Tone; children?: ReactNode; onClose?: () => void; className?: string }) {
  if (!children) return null
  const t = TONE[tone]
  return (
    <div role={tone === 'error' ? 'alert' : 'status'} className={`mb-4 flex items-start gap-2.5 rounded-lg border px-3.5 py-2.5 text-sm ${t.box} ${className}`}>
      <t.Icon className={`w-4 h-4 mt-0.5 shrink-0 ${t.icon}`} aria-hidden="true" />
      <div className="min-w-0 flex-1 break-words">{children}</div>
      {onClose && <button type="button" onClick={onClose} aria-label="Close this message" className="-mr-1 p-0.5 rounded opacity-60 hover:opacity-100"><X className="w-4 h-4" /></button>}
    </div>
  )
}

// ── Cards and sections ───────────────────────────────────────────────────────────────────────────────

/** A card with a title row. `flush` leaves the body without padding, for a table that runs to the edges. */
export function Section({ title, description, info, actions, flush, className = '', children }: {
  title?: ReactNode
  description?: ReactNode
  info?: string
  actions?: ReactNode
  flush?: boolean
  className?: string
  children: ReactNode
}) {
  return (
    <section className={`${card} min-w-0 ${className}`}>
      {(title || actions) && (
        <div className={`flex flex-wrap items-center justify-between gap-x-3 gap-y-2 px-4 pt-3.5 ${flush ? 'pb-3 border-b border-gray-200' : 'pb-1'}`}>
          <div className="min-w-0">
            {title && <h2 className="text-sm leading-5 font-semibold tracking-normal text-gray-900">{title}{info && <InfoTip text={info} />}</h2>}
            {description && <p className="mt-0.5 text-xs text-gray-500">{description}</p>}
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </div>
      )}
      <div className={flush ? '' : 'p-4 pt-3'}>{children}</div>
    </section>
  )
}

/** The change of a figure against the previous period of the same length, in per cent (null when it cannot be said). */
export function changePct(now: number | null | undefined, before: number | null | undefined): number | null {
  if (now == null || before == null || !Number.isFinite(now) || !Number.isFinite(before)) return null
  if (before === 0) return now === 0 ? 0 : null
  return Math.round(((now - before) / Math.abs(before)) * 100)
}

/** A small line of the figure over the period, in the series blue. No axes: the tile's number says the size. */
export function Sparkline({ values, className = '' }: { values: readonly number[]; className?: string }) {
  const v = values.filter(n => Number.isFinite(n))
  if (v.length < 2) return null
  const w = 96, h = 32, max = Math.max(...v), min = Math.min(...v), span = max - min || 1
  const pts = v.map((n, i) => `${((i / (v.length - 1)) * w).toFixed(1)},${(h - 2 - ((n - min) / span) * (h - 4)).toFixed(1)}`).join(' ')
  return (
    <svg viewBox={`0 0 ${w} ${h}`} width={w} height={h} className={`shrink-0 text-primary-600 ${className}`} aria-hidden="true" preserveAspectRatio="none">
      <polyline points={pts} fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  )
}

/**
 * A headline figure (docs/DESIGN.md, section 9, "KPI tile"): a small label, the number (no colour), one line under
 * it. Optional: the change against the previous period (arrow and per cent; green or red only for that), a
 * sparkline, and `onOpen` when the tile opens a breakdown. `error` replaces the number with "could not load":
 * a figure that was not read is never shown as 0.
 * A tile that opens is a card with a button laid over it, not a button around it: the (i) is a button too, and a
 * button may not hold another one. The (i) sits above the overlay, so both can be pressed.
 */
export function Tile({ label: name, value, note, info, delta, lowerIsBetter, spark, onOpen, error, loading }: {
  label: ReactNode
  value: ReactNode
  note?: ReactNode
  info?: string
  /** Change vs the previous period, in per cent (see changePct). */
  delta?: number | null
  /** For costs, failures and the like: a fall is good news. */
  lowerIsBetter?: boolean
  spark?: readonly number[]
  onOpen?: () => void
  error?: boolean | string
  loading?: boolean
}) {
  const nameId = useId()
  const up = delta != null && delta > 0
  const down = delta != null && delta < 0
  const good = lowerIsBetter ? down : up
  const bad = lowerIsBetter ? up : down
  const body = (
    <>
      <div className="flex items-center gap-1 text-xs text-gray-500"><span id={nameId}>{name}</span>{info && <span className="relative z-10 inline-flex"><InfoTip text={info} /></span>}</div>
      <div id={`${nameId}-value`} className="mt-0.5 flex items-end justify-between gap-2">
        <div className="min-w-0 text-[26px] leading-8 font-semibold tracking-tight text-gray-900 tabular-nums break-words">
          {loading ? <span className="admin-skeleton inline-block h-7 w-16 align-middle" /> : error ? <span className="text-base font-medium text-red-700">Could not load</span> : value}
        </div>
        {!error && !loading && spark && <Sparkline values={spark} />}
      </div>
      {(note || (delta != null && !error && !loading)) && (
        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-gray-500">
          {delta != null && !error && !loading && (
            <span className={`inline-flex items-center gap-0.5 font-medium ${good ? 'text-emerald-700' : bad ? 'text-red-700' : 'text-gray-500'}`}
              title="Change against the previous period of the same length">
              <span aria-hidden="true">{up ? '▲' : down ? '▼' : '■'}</span>{up ? '+' : ''}{delta}%<span className="sr-only"> against the previous period</span>
            </span>
          )}
          {typeof error === 'string' && error ? <span className="text-red-700">{error}</span> : note}
        </div>
      )}
    </>
  )
  return onOpen ? (
    <div className={`${card} relative px-4 py-3 min-w-0 hover:border-gray-400 transition-colors`}>
      <button type="button" onClick={onOpen} aria-labelledby={`${nameId} ${nameId}-value`} className="absolute inset-0 rounded-xl" />
      {body}
    </div>
  ) : (
    <div className={`${card} px-4 py-3 min-w-0`}>{body}</div>
  )
}

/** A row of tiles: four a row on a desktop, two on a phone. */
export function TileRow({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`grid grid-cols-2 lg:grid-cols-4 gap-4 ${className}`}>{children}</div>
}

/**
 * "Could not read X. Figures may be incomplete." with Retry. Every figure page shows this where a read failed,
 * never a 0 or "Nothing in this period" (audit 2026-12-14, "States").
 */
export function DataError({ what, detail, onRetry }: { what: string; detail?: string; onRetry?: () => void }) {
  return (
    <Notice tone="error">
      <span>Could not load {what}. Figures may be incomplete.{detail ? ` (${detail})` : ''}</span>
      {onRetry && <button type="button" onClick={onRetry} className="ml-2 underline font-medium">Retry</button>}
    </Notice>
  )
}

/** "Live, read 09:28 IST": when the figures on a page were read. `lag` adds a note such as "Azure bills lag up to a day". */
export function AsOf({ at, lag, live = true }: { at: string | number | Date | null | undefined; lag?: string; live?: boolean }) {
  if (!at) return null
  const t = at instanceof Date ? at.getTime() : typeof at === 'number' ? at : Date.parse(at)
  if (!Number.isFinite(t)) return null
  const d = new Date(t + 5.5 * 3_600_000)
  const hm = `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`
  return <span>{live ? 'Live, read' : 'Read'} {hm} IST{lag ? ` · ${lag}` : ''}</span>
}

// ── Tables ───────────────────────────────────────────────────────────────────────────────────────────

export interface Column<T> {
  key: string
  header: ReactNode
  /** What the cell shows. */
  cell: (row: T) => ReactNode
  /** What the column sorts and searches by, and what goes into the CSV. */
  value?: (row: T) => string | number | null | undefined
  /** Numbers: right-aligned, tabular figures. */
  numeric?: boolean
  className?: string
}

/**
 * One table for every admin list (docs/DESIGN.md, section 9, "Tables"): a sticky grey header, a hairline between
 * rows, a grey hover, numbers right-aligned in tabular figures, sorting by a header, a search box, a pager and a
 * CSV download. `empty` says why there is nothing ("No enquiries between 7 and 14 Dec").
 */
export function DataTable<T>({ rows, columns, rowKey, empty = 'Nothing to show.', search = true, pageSize = 25, csvName, onRowClick, className = '' }: {
  rows: readonly T[]
  columns: ReadonlyArray<Column<T>>
  rowKey: (row: T, i: number) => string
  empty?: ReactNode
  search?: boolean
  pageSize?: number
  /** Show "Download CSV" and use this file name. */
  csvName?: string
  onRowClick?: (row: T) => void
  className?: string
}) {
  const [q, setQ] = useState('')
  const [sort, setSort] = useState<{ key: string; dir: 1 | -1 } | null>(null)
  const [page, setPage] = useState(0)
  const val = (c: Column<T>, r: T) => (c.value ? c.value(r) : (() => { const v = c.cell(r); return typeof v === 'string' || typeof v === 'number' ? v : '' })())
  const needle = q.trim().toLowerCase()
  let list = needle ? rows.filter(r => columns.some(c => String(val(c, r) ?? '').toLowerCase().includes(needle))) : [...rows]
  if (sort) {
    const c = columns.find(x => x.key === sort.key)
    if (c) list = list.sort((a, b) => { const x = val(c, a) ?? '', y = val(c, b) ?? ''; return (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y))) * sort.dir })
  }
  const pages = Math.max(1, Math.ceil(list.length / pageSize))
  const at = Math.min(page, pages - 1)
  const shown = list.slice(at * pageSize, at * pageSize + pageSize)
  const download = () => {
    const esc = (v: unknown) => { const s = String(v ?? ''); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s }
    const head = columns.map(c => esc(typeof c.header === 'string' ? c.header : c.key)).join(',')
    const body = list.map(r => columns.map(c => esc(val(c, r))).join(',')).join('\n')
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([`${head}\n${body}`], { type: 'text/csv' }))
    a.download = `${csvName || 'table'}.csv`
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  }
  return (
    <div className={`min-w-0 ${className}`}>
      {(search || csvName) && rows.length > 0 && (
        <div className="mb-3 flex flex-wrap items-center gap-2">
          {search && <input value={q} onChange={e => { setQ(e.target.value); setPage(0) }} placeholder="Search" aria-label="Search the table" className={`${field} !w-64 max-w-full !py-1.5`} />}
          <span className="text-xs text-gray-500">{list.length === rows.length ? `${rows.length} rows` : `${list.length} of ${rows.length} rows`}</span>
          {csvName && <button type="button" onClick={download} className={`${btn} ${small} ml-auto`}>Download CSV</button>}
        </div>
      )}
      <div className="overflow-x-auto rounded-lg border border-gray-200">
        <table className="w-full text-sm">
          <thead className="sticky top-0 bg-gray-50 text-xs text-gray-500">
            <tr>
              {columns.map(c => {
                const on = sort?.key === c.key
                return (
                  <th key={c.key} scope="col" aria-sort={on ? (sort!.dir === 1 ? 'ascending' : 'descending') : undefined} className={`px-3 py-2 font-medium whitespace-nowrap ${c.numeric ? 'text-right' : 'text-left'} ${c.className || ''}`}>
                    <button type="button" className="hover:text-gray-900" onClick={() => setSort(s => (s?.key === c.key ? { key: c.key, dir: (s.dir * -1) as 1 | -1 } : { key: c.key, dir: c.numeric ? -1 : 1 }))}>
                      {c.header}{on ? (sort!.dir === 1 ? ' ↑' : ' ↓') : ''}
                    </button>
                  </th>
                )
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200 bg-raised">
            {shown.length === 0 ? (
              <tr><td colSpan={columns.length} className="px-3 py-8 text-center text-[13px] text-gray-500">{rows.length ? 'Nothing matches the search.' : empty}</td></tr>
            ) : shown.map((r, i) => (
              <tr key={rowKey(r, i)} onClick={onRowClick ? () => onRowClick(r) : undefined} className={`hover:bg-gray-50 ${onRowClick ? 'cursor-pointer' : ''}`}>
                {columns.map(c => <td key={c.key} className={`px-3 py-2 text-gray-800 ${c.numeric ? 'text-right tabular-nums' : ''} ${c.className || ''}`}>{c.cell(r)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {pages > 1 && (
        <div className="mt-2 flex items-center justify-end gap-2 text-xs text-gray-500">
          <button type="button" className={`${btn} ${small}`} disabled={at === 0} onClick={() => setPage(at - 1)}>Previous</button>
          <span>Page {at + 1} of {pages}</span>
          <button type="button" className={`${btn} ${small}`} disabled={at >= pages - 1} onClick={() => setPage(at + 1)}>Next</button>
        </div>
      )}
    </div>
  )
}

// ── Choosing ─────────────────────────────────────────────────────────────────────────────────────────

/**
 * One way to pick between a few views or filters of the same page: a row of segments. A count beside a label
 * says how many are in it.
 */
export function Segmented<K extends string>({ value, onChange, options, ariaLabel, className = '' }: {
  value: K
  onChange: (k: K) => void
  options: ReadonlyArray<{ key: K; label: ReactNode; count?: number }>
  ariaLabel: string
  className?: string
}) {
  return (
    <div role="tablist" aria-label={ariaLabel} className={`inline-flex max-w-full overflow-x-auto rounded-lg border border-gray-200 bg-gray-100 p-0.5 ${className}`}>
      {options.map(o => {
        const on = o.key === value
        return (
          <button key={o.key} type="button" role="tab" aria-selected={on} onClick={() => onChange(o.key)}
            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-3 py-1.5 text-[13px] transition-colors ${on ? 'bg-raised text-gray-900 font-semibold shadow-sm' : 'text-gray-600 hover:text-gray-900'}`}>
            {o.label}
            {o.count !== undefined && <span className={`min-w-[18px] rounded-full px-1.5 text-[11px] leading-[18px] text-center ${on ? 'bg-primary-100 text-primary-700' : 'bg-gray-200 text-gray-600'}`}>{o.count}</span>}
          </button>
        )
      })}
    </div>
  )
}

// ── States ───────────────────────────────────────────────────────────────────────────────────────────

const PILL = {
  neutral: 'bg-gray-100 text-gray-700',
  good: 'bg-emerald-50 text-emerald-700',
  warn: 'bg-amber-50 text-amber-800',
  bad: 'bg-red-50 text-red-700',
  accent: 'bg-primary-50 text-primary-700',
} as const

/** A small word that says where a thing stands: Live, Draft, Paused, Failed. */
export function Pill({ tone = 'neutral', dot, children }: { tone?: keyof typeof PILL; dot?: boolean; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ${PILL[tone]}`}>
      {dot && <i className="w-1.5 h-1.5 rounded-full bg-current" aria-hidden="true" />}{children}
    </span>
  )
}

/** What a list shows when there is nothing in it: what that means, and the next step if there is one. */
export function EmptyState({ icon: Icon, title, hint, action }: { icon?: React.ComponentType<{ className?: string; strokeWidth?: number }>; title: ReactNode; hint?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center text-center px-6 py-10">
      {Icon && <span className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-gray-100 text-gray-500"><Icon className="w-5 h-5" strokeWidth={1.75} /></span>}
      <p className="text-sm font-medium text-gray-800">{title}</p>
      {hint && <p className="mt-1 max-w-md text-[13px] text-gray-500">{hint}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

/** While a page or a list is being read: grey shapes where it will be, never "nothing yet". */
export function Loading({ rows = 3, tiles = 0, label = 'Loading' }: { rows?: number; tiles?: number; label?: string }) {
  return (
    <div aria-busy="true" aria-label={label} className="space-y-3">
      {tiles > 0 && <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">{Array.from({ length: tiles }, (_, i) => <div key={i} className="admin-skeleton h-[76px]" />)}</div>}
      {Array.from({ length: rows }, (_, i) => <div key={i} className="admin-skeleton h-16" />)}
    </div>
  )
}

// ── Asking before doing ──────────────────────────────────────────────────────────────────────────────

export interface AskOptions {
  /** Names the thing: "Delete this draft?" */
  title: string
  /** One or two plain lines on what will happen. */
  body?: ReactNode
  /** The word on the button that does it: "Delete", "Send". */
  yes?: string
  no?: string
  /** Red button: only for a step that cannot be taken back. */
  danger?: boolean
  /** Ask for a typed answer too; the window gives back what was typed. */
  field?: { label: string; placeholder?: string; mustBe?: string }
}
type Asking = AskOptions & { done: (answer: string | null) => void }
let openAsk: ((a: Asking) => void) | null = null

/**
 * A question to the person, as a small window of the page, never the browser's grey pop-up (docs/DESIGN.md,
 * section 9, "Asking before doing"). Resolves true for yes, false for no.
 *   if (!(await ask({ title: 'Delete this draft?', yes: 'Delete', danger: true }))) return
 */
export function ask(o: AskOptions): Promise<boolean> {
  return askFor(o).then(a => a !== null)
}
/** The same window with a field: gives back what was typed, or null for no. */
export function askFor(o: AskOptions): Promise<string | null> {
  if (!openAsk) {
    // No frame on this page (sign-in and the like): fall back to the browser's own question
    if (o.field) return Promise.resolve(window.prompt(`${o.title}\n\n${typeof o.body === 'string' ? o.body : ''}`))
    return Promise.resolve(window.confirm(`${o.title}${typeof o.body === 'string' ? `\n\n${o.body}` : ''}`) ? '' : null)
  }
  return new Promise(done => openAsk!({ ...o, done }))
}

/** Mounted once, in the admin frame. */
export function AskHost() {
  const [a, setA] = useState<Asking | null>(null)
  const [text, setText] = useState('')
  const yesRef = useRef<HTMLButtonElement>(null)
  const fieldRef = useRef<HTMLInputElement>(null)
  useEffect(() => { openAsk = x => { setText(''); setA(x) }; return () => { openAsk = null } }, [])
  useEffect(() => { if (a) setTimeout(() => (a.field ? fieldRef.current : yesRef.current)?.focus(), 0) }, [a])
  if (!a) return null
  const close = (answer: string | null) => { a.done(answer); setA(null) }
  const ok = !a.field?.mustBe || text.trim() === a.field.mustBe
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4" role="alertdialog" aria-modal="true" aria-labelledby="admin-ask-title"
      onKeyDown={e => { if (e.key === 'Escape') { e.preventDefault(); close(null) } }}>
      <div className="absolute inset-0 bg-gray-900/25 backdrop-blur-[2px]" onClick={() => close(null)} aria-hidden="true" />
      <form className="relative w-full max-w-md rounded-xl border border-gray-200 bg-raised p-5 shadow-2xl"
        onSubmit={e => { e.preventDefault(); if (ok) close(a.field ? text : '') }}>
        <h2 id="admin-ask-title" className="text-base leading-6 font-semibold tracking-normal text-gray-900 flex items-start gap-2">
          {a.danger && <AlertTriangle className="w-5 h-5 mt-0.5 shrink-0 text-red-600" aria-hidden="true" />}{a.title}
        </h2>
        {a.body && <div className="mt-2 text-sm leading-relaxed text-gray-600 whitespace-pre-line">{a.body}</div>}
        {a.field && (
          <div className="mt-4">
            <label className={label} htmlFor="admin-ask-field">{a.field.label}</label>
            <input id="admin-ask-field" ref={fieldRef} value={text} onChange={e => setText(e.target.value)} placeholder={a.field.placeholder} className={field} autoComplete="off" />
          </div>
        )}
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <button type="button" onClick={() => close(null)} className={btn}>{a.no || 'Cancel'}</button>
          <button type="submit" ref={yesRef} disabled={!ok} className={a.danger ? btnDanger : btnPrimary}>{a.yes || 'Yes'}</button>
        </div>
      </form>
    </div>
  )
}

/** On or paused, for a whole page's job (a series, a campaign, the autopilot). Says what it is now, in words. */
export function PowerSwitch({ on, busy, onChange, onLabel = 'On', offLabel = 'Paused', what }: { on: boolean; busy?: boolean; onChange: (on: boolean) => void; onLabel?: string; offLabel?: string; what: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={`${what}: ${on ? onLabel : offLabel}`} disabled={busy} onClick={() => onChange(!on)}
      className={`inline-flex items-center gap-2.5 h-9 pl-2 pr-3.5 rounded-lg border text-[13px] font-medium transition-colors disabled:opacity-60 ${on ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-gray-200 bg-raised text-gray-700 hover:border-gray-400'}`}>
      <span className={`relative inline-flex h-5 w-9 shrink-0 rounded-full transition-colors ${on ? 'bg-emerald-600' : 'bg-gray-300'}`} aria-hidden="true">
        <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-[#fff] shadow transition-transform ${on ? 'translate-x-[18px]' : 'translate-x-0.5'}`} />
      </span>
      {busy ? 'Saving…' : on ? onLabel : offLabel}
    </button>
  )
}
