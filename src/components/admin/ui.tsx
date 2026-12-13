'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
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
export function AdminPage({ title, description, info, meta, actions, width = 'full', fill, children }: {
  title: ReactNode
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
      <PageHeader title={title} description={description} info={info} meta={meta} actions={actions} />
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

/** A headline figure: a small label, the number, one line under it. The number takes no colour. */
export function Tile({ label: name, value, note, info }: { label: ReactNode; value: ReactNode; note?: ReactNode; info?: string }) {
  return (
    <div className={`${card} px-4 py-3 min-w-0`}>
      <div className="flex items-center gap-1 text-xs text-gray-500">{name}{info && <InfoTip text={info} />}</div>
      <div className="mt-0.5 text-2xl font-semibold tracking-tight text-gray-900 break-words">{value}</div>
      {note && <div className="mt-0.5 text-xs text-gray-500">{note}</div>}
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
