'use client'

import { useCallback, useEffect, useState } from 'react'
import { Check, Copy, Loader2, Plus, Ticket, Trash2 } from 'lucide-react'
import { EmptyState, Loading, Notice, Pill, ask, btn as kitBtn, btnGhost, btnPrimary, card, field as kitField, label as kitLabel, small } from '@/components/admin/ui'

interface Coupon { code: string; percent: number; slug: string; expiresAt: string; maxUses: number; uses: number; active: boolean; note: string; createdAt: string }
interface CourseOption { slug: string; title: string }

const btn = `${kitBtn} ${small}`
const primary = btnPrimary
const field = kitField
const chip = (on: boolean) => `h-8 px-3 text-[13px] font-medium rounded-lg border transition-colors ${on ? 'bg-primary-50 text-primary-700 border-primary-300' : 'border-gray-200 text-gray-700 bg-raised hover:bg-gray-50'}`

const SCOPES: Record<string, string> = { '': 'Every course', 'ai-weekend': 'The AI Weekend', '*': 'Every course and the AI Weekend' }
const DISCOUNTS = [[100, 'Nothing to pay (100% off)'], [80, '80% off'], [50, '50% off'], [20, '20% off']] as const
const PERIODS = [['24', '24 hours'], ['72', '3 days'], ['168', '7 days'], ['720', '30 days'], ['2160', '90 days'], ['never', 'No end date'], ['pick', 'Pick a date and time']] as const

const when = (iso: string) => new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' })

function status(c: Coupon): { label: string; tone: 'neutral' | 'bad' | 'warn' | 'good' } {
  if (!c.active) return { label: 'Switched off', tone: 'neutral' }
  if (c.expiresAt && Date.parse(c.expiresAt) <= Date.now()) return { label: 'Expired', tone: 'bad' }
  if (c.maxUses > 0 && c.uses >= c.maxUses) return { label: 'Used up', tone: 'warn' }
  return { label: 'Working', tone: 'good' }
}

/** Coupon codes: make one, see how often each was used, switch one off. */
export default function Coupons({ courses }: { courses: CourseOption[] }) {
  const [coupons, setCoupons] = useState<Coupon[] | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState('')
  const [copied, setCopied] = useState('')

  const [percent, setPercent] = useState('100')
  const [other, setOther] = useState(false)
  const [period, setPeriod] = useState<string>('168')
  const [until, setUntil] = useState('')
  const [maxUses, setMaxUses] = useState('')
  const [slug, setSlug] = useState('')
  const [code, setCode] = useState('')
  const [note, setNote] = useState('')

  const call = useCallback(async (method: string, body?: unknown) => {
    const r = await fetch('/api/admin/coupons', { method, ...(body ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}) }).catch(() => null)
    const j = r ? await r.json().catch(() => ({})) : {}
    if (!r?.ok) { setError(j.error || `Could not reach the server (${r?.status ?? 'offline'})`); return null }
    setCoupons(j.coupons)
    return j
  }, [])
  useEffect(() => { call('GET') }, [call])

  async function create(e: React.FormEvent) {
    e.preventDefault()
    setError(''); setNotice('')
    let expiresAt = ''
    if (period === 'pick') {
      if (!until) { setError('Pick the date and time the code stops working.'); return }
      expiresAt = new Date(until).toISOString()
    } else if (period !== 'never') {
      expiresAt = new Date(Date.now() + Number(period) * 3_600_000).toISOString()
    }
    setBusy('create')
    const j = await call('POST', { code, percent, expiresAt, maxUses, slug, note })
    setBusy('')
    if (!j) return
    setNotice(`Code ${j.code} is ready to share.`)
    setCode(''); setNote('')
  }

  async function change(method: 'PATCH' | 'DELETE', body: { code: string; active?: boolean }) {
    setError(''); setNotice(''); setBusy(body.code)
    await call(method, body)
    setBusy('')
  }

  const copy = (c: string) => navigator.clipboard?.writeText(c).then(() => { setCopied(c); setTimeout(() => setCopied(''), 1500) }).catch(() => {})
  const title = (s: string) => SCOPES[s] || courses.find((c) => c.slug === s)?.title || s

  return (
    <>
      <Notice tone="error" onClose={() => setError('')}>{error}</Notice>
      <Notice tone="success" onClose={() => setNotice('')}>{notice}</Notice>

      <form onSubmit={create} className={`${card} p-4 lg:p-5 mb-4 space-y-4`}>
        <div className="text-sm font-semibold text-gray-900">Make a coupon code</div>

        <div>
          <div className={kitLabel}>What the code gives</div>
          <div className="flex flex-wrap items-center gap-1.5">
            {DISCOUNTS.map(([p, label]) => (
              <button type="button" key={p} onClick={() => { setPercent(String(p)); setOther(false) }} className={chip(!other && percent === String(p))}>{label}</button>
            ))}
            <button type="button" onClick={() => setOther(true)} className={chip(other)}>Other</button>
            {other && <label className="text-sm text-gray-600"><input value={percent} onChange={(e) => setPercent(e.target.value)} inputMode="numeric" aria-label="Percent off" className={`${field} !w-20 mr-1`} />% off</label>}
          </div>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <label className="block">
            <span className={kitLabel}>Works for</span>
            <select value={period} onChange={(e) => setPeriod(e.target.value)} className={field}>
              {PERIODS.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
            </select>
            {period === 'pick' && <input type="datetime-local" value={until} onChange={(e) => setUntil(e.target.value)} aria-label="Stops working at" className={`${field} mt-1.5`} />}
          </label>
          <label className="block">
            <span className={kitLabel}>How many people can use it</span>
            <input value={maxUses} onChange={(e) => setMaxUses(e.target.value.replace(/\D/g, ''))} inputMode="numeric" placeholder="No limit" className={field} />
          </label>
          <label className="block">
            <span className={kitLabel}>Good for</span>
            <select value={slug} onChange={(e) => setSlug(e.target.value)} className={field}>
              {Object.entries(SCOPES).map(([v, label]) => <option key={v} value={v}>{label}</option>)}
              {courses.map((c) => <option key={c.slug} value={c.slug}>{c.title}</option>)}
            </select>
          </label>
          <label className="block">
            <span className={kitLabel}>Code</span>
            <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, ''))} maxLength={24} placeholder="Made for you if left empty" className={field} />
          </label>
        </div>

        <div className="flex flex-wrap items-end gap-3">
          <label className="block flex-1 min-w-[220px]">
            <span className={kitLabel}>Note for the team (buyers do not see it)</span>
            <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} placeholder="For example: Diwali offer, LinkedIn post" className={field} />
          </label>
          <button type="submit" disabled={busy === 'create'} className={primary}>
            {busy === 'create' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}Make the code
          </button>
        </div>
      </form>

      {!coupons ? (error ? null : <Loading rows={3} />) : (
        <div className={`${card} overflow-auto`}>
          <table className="w-full text-[13px] min-w-[820px]">
            <thead className="bg-gray-50 text-xs text-gray-600">
              <tr>{['Code', 'Gives', 'Good for', 'Used', 'Works until', 'Status', ''].map((h) => <th key={h} className="text-left px-3 py-2 font-medium">{h}</th>)}</tr>
            </thead>
            <tbody>
              {coupons.map((c) => {
                const s = status(c)
                return (
                  <tr key={c.code} className="border-t border-gray-200 align-top hover:bg-gray-50">
                    <td className="px-3 py-2.5">
                      <button type="button" onClick={() => copy(c.code)} title="Copy the code" className="inline-flex items-center gap-1.5 font-mono font-semibold text-gray-900 hover:text-primary-700">
                        {c.code}{copied === c.code ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5 text-gray-500" />}
                      </button>
                      {c.note && <div className="text-xs text-gray-500 mt-0.5">{c.note}</div>}
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap font-medium">{c.percent >= 100 ? 'Nothing to pay' : `${c.percent}% off`}</td>
                    <td className="px-3 py-2.5 text-gray-600">{title(c.slug)}</td>
                    <td className="px-3 py-2.5 whitespace-nowrap tabular-nums">{c.uses}{c.maxUses > 0 ? ` of ${c.maxUses}` : ''} <span className="text-gray-500">{c.maxUses > 0 ? '' : 'people, no limit'}</span></td>
                    <td className="px-3 py-2.5 whitespace-nowrap text-gray-600">{c.expiresAt ? when(c.expiresAt) : 'No end date'}</td>
                    <td className="px-3 py-2.5"><Pill tone={s.tone} dot>{s.label}</Pill></td>
                    <td className="px-3 py-2.5">
                      <div className="flex items-center justify-end gap-1.5">
                        <button onClick={() => change('PATCH', { code: c.code, active: !c.active })} disabled={busy === c.code} className={btn}>{c.active ? 'Switch off' : 'Switch on'}</button>
                        <button onClick={async () => { if (await ask({ title: `Delete the code ${c.code}?`, body: 'People who already used it keep what they got.', yes: 'Delete', danger: true })) change('DELETE', { code: c.code }) }} disabled={busy === c.code} aria-label={`Delete ${c.code}`} className={`${btnGhost} !w-8 !px-0 hover:!text-red-700 hover:!bg-red-50`}><Trash2 className="w-3.5 h-3.5" /></button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          {coupons.length === 0 && <EmptyState icon={Ticket} title="No coupon codes yet." hint="Make the first one above." />}
        </div>
      )}
      <p className="text-xs text-gray-500 mt-3">A buyer types the code on the course page, or in the AI Weekend's registration form, and sees the lower price before paying. A code that takes 100% off leaves nothing to pay. Each person counts once per course or per weekend, when it becomes theirs. Only managers can make or change codes.</p>
    </>
  )
}
