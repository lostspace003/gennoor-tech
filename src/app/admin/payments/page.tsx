'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import * as XLSX from 'xlsx'
import { Download, RefreshCw, Receipt, SearchX } from 'lucide-react'
import Coupons from './Coupons'
import { DateRangeFilter, type DateRange } from '@/components/crm/shared'
import { AdminPage, DataError, EmptyState, Loading, Notice, Pill, Segmented, Tile, TileRow, ask, btn as kitBtn, btnPrimary, field, small } from '@/components/admin/ui'
import { inRange, istStamp, lastDaysIST, rangeIST, todayIST } from '@/lib/ist-range'
import { revenue, type PurchaseKind } from '@/lib/revenue'

interface Payment { at: string; kind: 'course' | 'weekend'; what: string; name: string; email: string; amount: number; currency: 'USD' | 'INR'; paymentId: string; coupon?: string; cohort?: string; cohortLabel?: string; purchase: PurchaseKind; label: string; mode?: string; manual?: boolean; staff: boolean }
interface PriceRow { slug: string; code: string; title: string; kind: string; price: { usd: number; inr: number } | null; custom: boolean; previews: number; offer: { on: boolean; percent: number }; regular: { usd: number; inr: number } | null }
interface Data { payments: Payment[]; prices: PriceRow[]; defaultPrice: { usd: number; inr: number }; previewMax: number; online: boolean; testMode: boolean; errors?: string[]; readAt?: string }

/** The India days a picked range covers (src/lib/ist-range.ts): "Today" is the India day, "7 days" is seven of them. */
const istOf = (r: DateRange) => (r.days > 0 ? lastDaysIST(r.days) : rangeIST(r.from || '2020-01-01', r.to || todayIST()))
const KIND_TONE: Record<PurchaseKind, 'good' | 'accent' | 'warn'> = { paid: 'good', coupon: 'accent', test: 'warn' }

const btn = `${kitBtn} ${small}`
const primary = `${btnPrimary} ${small}`
const money = (amount: number, currency: string) => (currency === 'INR' ? `₹${Math.round(amount).toLocaleString('en-IN')}` : `$${amount.toFixed(2)}`)

const OFFER_PERCENTS = [10, 20, 30, 40, 50, 60, 70]

/** Money received, what each course costs, and coupon codes. */
export default function PaymentsPage() {
  const [data, setData] = useState<Data | null>(null)
  const [tab, setTab] = useState<'payments' | 'prices' | 'coupons'>('payments')
  const [kind, setKind] = useState<'all' | 'course' | 'weekend'>('all')
  // One AI Weekend at a time: each month's weekend has its own people and its own money
  const [weekend, setWeekend] = useState('')
  const [q, setQ] = useState('')
  const [range, setRange] = useState<DateRange | null>(null) // null = all time
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState('')
  const [edit, setEdit] = useState<Record<string, { usd: string; inr: string }>>({})

  const load = useCallback(async () => {
    const r = await fetch('/api/admin/payments').catch(() => null)
    const j = r ? await r.json().catch(() => ({})) : {}
    if (!r?.ok) { setError(j.error || `Could not load (${r?.status ?? 'offline'})`); return }
    setData(j)
  }, [])
  useEffect(() => { load() }, [load])

  const rows = useMemo(() => {
    const n = q.trim().toLowerCase()
    const ist = range ? istOf(range) : null
    return (data?.payments || []).filter((p) => (kind === 'all' || p.kind === kind) && (!weekend || p.cohort === weekend) && (!ist || inRange(p.at, ist)) && (!n || `${p.name} ${p.email} ${p.what} ${p.paymentId}`.toLowerCase().includes(n)))
  }, [data, kind, q, weekend, range])
  // ONE money calculation (src/lib/revenue.ts). A coupon enrolment is never a payment, a payer or money; staff and test
  // accounts are listed but never counted (the server marks them).
  const sum = useMemo(() => revenue(rows, undefined, (e) => rows.some((p) => p.staff && p.email === e)), [rows])
  const paidAll = useMemo(() => (data?.payments || []).filter((p) => p.purchase === 'paid' && !p.staff).length, [data])
  const weekends = useMemo(() => [...new Map((data?.payments || []).filter((p) => p.cohort).map((p) => [p.cohort!, p.cohortLabel || p.cohort!])).entries()].sort((a, b) => b[0].localeCompare(a[0])), [data])

  async function savePrice(slug: string, body: Record<string, unknown>) {
    setBusy(slug); setError(''); setNotice('')
    const r = await fetch('/api/admin/payments', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ slug, ...body }) }).catch(() => null)
    const j = r ? await r.json().catch(() => ({})) : {}
    setBusy('')
    if (!r?.ok) { setError(j.error || 'Could not save the price'); return }
    setData((d) => (d ? { ...d, prices: j.prices } : d))
    setEdit((e) => { const n = { ...e }; delete n[slug]; return n })
    setNotice('Saved. The course page shows it within a minute.')
  }

  function excel() {
    const sheet = XLSX.utils.json_to_sheet(rows.map((p) => ({
      Date: istStamp(p.at), For: p.what, Type: p.kind === 'course' ? 'Course' : 'AI Weekend', Kind: p.label + (p.staff ? ' (staff/test, not counted)' : ''), Name: p.name, Email: p.email,
      Amount: p.purchase === 'paid' ? p.amount : 0, Currency: p.currency, 'Coupon code': p.coupon || '', 'Payment reference': p.paymentId || (p.purchase === 'coupon' ? 'coupon enrolment' : 'marked by hand'),
    })))
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, sheet, 'Payments')
    XLSX.writeFile(wb, `gennoor-payments-${new Date().toISOString().slice(0, 10)}.xlsx`)
  }

  return (
    <AdminPage title="Payments" description="Money received for courses, coupon enrolments kept apart, what each course costs, its offer, and coupon codes."
      asOf={data?.readAt}
      actions={<button onClick={load} className={kitBtn}><RefreshCw className="w-3.5 h-3.5" />Refresh</button>}>
      {data && (data.online
        ? data.testMode && <Notice tone="warning">Razorpay is in <b>test mode</b>. No real money moves.</Notice>
        : <Notice tone="info">Online payment is off because the Razorpay keys are not set. Courses cannot be bought until they are.</Notice>)}
      <Notice tone="error" onClose={() => setError('')}>{error}</Notice>
      {!!data?.errors?.length && <DataError what={data.errors.join(', ')} onRetry={load} />}
      <Notice tone="success" onClose={() => setNotice('')}>{notice}</Notice>

      {!data ? (error ? null : <Loading tiles={4} rows={4} />) : (
        <>
          <div className="mb-4">
            <Segmented ariaLabel="Payments sections" value={tab} onChange={(t) => { setTab(t); setNotice('') }}
              options={[{ key: 'payments', label: 'Money received', count: paidAll }, { key: 'prices', label: 'Course prices and offers' }, { key: 'coupons', label: 'Coupon codes' }]} />
          </div>

          {tab === 'payments' ? (
            <>
              <TileRow className="mb-4">
                <Tile label="Paid" value={sum.paid} note={`${money(sum.usd, 'USD')} · ${money(sum.inr, 'INR')}`} info="Real money received (Razorpay live mode, or an AI Weekend seat marked Paid by hand). Coupon enrolments and test payments are not counted." />
                <Tile label="Different payers" value={sum.payers} note="People who paid real money" />
                <Tile label="Coupon enrolments" value={sum.coupon} note={`${sum.couponPeople} people · not money, not payments`} info="Courses given through a coupon code with nothing to pay. They are never counted as payments, payers or paid customers." />
                <Tile label={sum.test ? 'Test payments' : 'Staff and test rows'} value={sum.test || sum.staff} note={sum.test ? 'Razorpay test mode: no real money' : 'Listed, never counted'} />
              </TileRow>
              <div className="flex flex-wrap items-center gap-2 mb-3">
                <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, email, course, reference" className={`${field} !h-9 !py-0 sm:!w-72`} />
                <Segmented ariaLabel="What was paid for" value={kind} onChange={(k) => { setKind(k); if (k === 'course') setWeekend('') }}
                  options={[{ key: 'all', label: 'Everything' }, { key: 'course', label: 'Courses' }, { key: 'weekend', label: 'AI Weekend' }]} />
                {weekends.length > 0 && (
                  <select value={weekend} onChange={(e) => { setWeekend(e.target.value); if (e.target.value) setKind('weekend') }} className="h-9 text-[13px] border border-gray-200 rounded-lg px-2.5 bg-raised text-gray-800" aria-label="Which AI Weekend">
                    <option value="">Every AI Weekend</option>
                    {weekends.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
                  </select>
                )}
                <span className="inline-flex flex-wrap items-center gap-1">
                  <button type="button" onClick={() => setRange(null)} aria-pressed={!range} className={`h-8 px-2.5 text-xs font-medium rounded-lg border ${!range ? 'bg-primary-50 text-primary-700 border-primary-200' : 'border-gray-200 text-gray-600 hover:bg-gray-50'}`}>All time</button>
                  <DateRangeFilter value={range || { days: -1, from: '', to: '' }} onChange={setRange} />
                </span>
                <button onClick={excel} disabled={!rows.length} className={`${kitBtn} ml-auto`}><Download className="w-3.5 h-3.5" />Download Excel</button>
              </div>
              <div className="rounded-xl border border-gray-200 bg-raised overflow-auto">
                <table className="w-full text-[13px] min-w-[760px]">
                  <thead className="bg-gray-50 text-xs text-gray-600 sticky top-0">
                    <tr>{['Date (IST)', 'Paid for', 'Kind', 'Person', 'Amount', 'Payment reference'].map((h) => <th key={h} className="text-left px-3 py-2 font-medium">{h}</th>)}</tr>
                  </thead>
                  <tbody>
                    {rows.map((p, i) => (
                      <tr key={`${p.paymentId}-${i}`} className="border-t border-gray-200 align-top hover:bg-gray-50">
                        <td className="px-3 py-2 whitespace-nowrap text-gray-500">{istStamp(p.at)}</td>
                        <td className="px-3 py-2"><div className="text-gray-900">{p.what}</div><div className="text-xs text-gray-500">{p.kind === 'course' ? 'Course' : 'AI Weekend'}</div></td>
                        <td className="px-3 py-2"><Pill tone={KIND_TONE[p.purchase]}>{p.label}</Pill>{p.staff && <div className="mt-0.5 text-xs text-gray-500">Staff or test: not counted</div>}</td>
                        <td className="px-3 py-2"><div className="font-medium text-gray-900">{p.name || 'No name given'}</div><a href={`mailto:${p.email}`} className="text-primary-700 hover:underline break-all">{p.email}</a></td>
                        <td className={`px-3 py-2 whitespace-nowrap tabular-nums text-right ${p.purchase === 'paid' ? 'font-semibold' : 'text-gray-500'}`}>{p.purchase === 'paid' ? money(p.amount, p.currency) : 'none'}</td>
                        <td className="px-3 py-2 text-gray-600 font-mono text-xs">
                          {p.paymentId || <span className="font-sans text-gray-500">{p.purchase === 'coupon' ? 'Coupon enrolment' : 'marked Paid by hand'}</span>}
                          {p.coupon && <div className="font-sans text-gray-500 mt-0.5">Coupon {p.coupon}</div>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {rows.length === 0 && (data.payments.length ? <EmptyState icon={SearchX} title="Nothing matches that search." hint="Try other words, or All time." /> : <EmptyState icon={Receipt} title={data.errors?.length ? 'Could not read the payments.' : 'No payments yet.'} hint={data.errors?.length ? 'See the message above, then Retry.' : 'They appear here the moment someone pays.'} />)}
              </div>
              <p className="text-xs text-gray-500 mt-3">Refunds are made in the Razorpay dashboard. Settlement dates and fees are shown there too.</p>
            </>
          ) : tab === 'coupons' ? (
            <Coupons courses={data.prices.filter((c) => c.price).map((c) => ({ slug: c.slug, title: c.title }))} />
          ) : (
            <>
              <p className="text-[13px] text-gray-600 mb-3">
                Every course costs <b>{money(data.defaultPrice.usd, 'USD')}</b> (<b>{money(data.defaultPrice.inr, 'INR')}</b> for buyers in India) unless you give it its own price here.
                Up to {data.previewMax} lessons of each course are free previews; which ones is set when the course is published.
                A course with its <b>offer</b> switched on shows a gold ribbon and a higher regular price struck through; buyers still pay the price in this table.
              </p>
              <div className="rounded-xl border border-gray-200 bg-raised overflow-auto">
                <table className="w-full text-[13px] min-w-[940px]">
                  <thead className="bg-gray-50 text-xs text-gray-600">
                    <tr>{['Course', 'Free previews', 'Price', 'Offer shown', 'Change the price'].map((h) => <th key={h} className="text-left px-3 py-2 font-medium">{h}</th>)}</tr>
                  </thead>
                  <tbody>
                    {data.prices.map((c) => {
                      const e = edit[c.slug]
                      return (
                        <tr key={c.slug} className="border-t border-gray-200 align-middle hover:bg-gray-50">
                          <td className="px-3 py-2.5"><div className="font-medium text-gray-900">{c.title}</div><div className="text-xs text-gray-500">{c.code}</div></td>
                          <td className="px-3 py-2.5 text-gray-600">{c.previews} lessons</td>
                          <td className="px-3 py-2.5 whitespace-nowrap">
                            {c.price ? <><span className="font-semibold">{money(c.price.usd, 'USD')}</span> <span className="text-gray-500">· {money(c.price.inr, 'INR')}</span></> : <span className="font-semibold text-emerald-700">Free</span>}
                            {!c.custom && <span className="ml-2 text-[11px] text-gray-500">standard</span>}
                          </td>
                          <td className="px-3 py-2.5">
                            {c.price ? (
                              <div className="flex items-center gap-2 whitespace-nowrap">
                                <button
                                  type="button" role="switch" aria-checked={c.offer.on} aria-label={`Offer on ${c.title}`} disabled={busy === c.slug}
                                  onClick={() => savePrice(c.slug, { offer: { on: !c.offer.on, percent: c.offer.percent } })}
                                  className={`relative w-9 h-5 rounded-full transition-colors disabled:opacity-50 ${c.offer.on ? 'bg-primary-600' : 'bg-gray-300'}`}
                                >
                                  <span className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-[#fff] shadow transition-transform ${c.offer.on ? 'translate-x-4' : ''}`} />
                                </button>
                                <select
                                  value={c.offer.percent} disabled={busy === c.slug} aria-label={`Percent off shown on ${c.title}`}
                                  onChange={(ev) => savePrice(c.slug, { offer: { on: c.offer.on, percent: Number(ev.target.value) } })}
                                  className="h-8 text-[13px] border border-gray-200 rounded-lg bg-raised pl-2 pr-7"
                                >
                                  {Array.from(new Set([...OFFER_PERCENTS, c.offer.percent])).sort((x, y) => x - y).map((p) => <option key={p} value={p}>{p}% off</option>)}
                                </select>
                                {c.regular ? <span className="text-xs text-gray-500">was <s>{money(c.regular.usd, 'USD')}</s> · <s>{money(c.regular.inr, 'INR')}</s></span> : <span className="text-xs text-gray-500">off</span>}
                              </div>
                            ) : <span className="text-xs text-gray-500">Free course</span>}
                          </td>
                          <td className="px-3 py-2.5">
                            {e ? (
                              <div className="flex flex-wrap items-center gap-1.5">
                                <label className="text-xs text-gray-500">$<input value={e.usd} onChange={(ev) => setEdit({ ...edit, [c.slug]: { ...e, usd: ev.target.value } })} inputMode="decimal" aria-label="Price in dollars" className="ml-1 w-20 h-8 border border-gray-200 rounded-lg bg-raised px-2 text-sm" /></label>
                                <label className="text-xs text-gray-500">₹<input value={e.inr} onChange={(ev) => setEdit({ ...edit, [c.slug]: { ...e, inr: ev.target.value } })} inputMode="numeric" aria-label="Price in rupees" className="ml-1 w-24 h-8 border border-gray-200 rounded-lg bg-raised px-2 text-sm" /></label>
                                <button onClick={() => savePrice(c.slug, { usd: e.usd, inr: e.inr })} disabled={busy === c.slug} className={primary}>{busy === c.slug ? 'Saving…' : 'Save'}</button>
                                <button onClick={() => setEdit((x) => { const n = { ...x }; delete n[c.slug]; return n })} className="text-xs text-gray-500 hover:text-gray-800 px-1">Cancel</button>
                              </div>
                            ) : (
                              <div className="flex flex-wrap items-center gap-1.5">
                                <button onClick={() => setEdit({ ...edit, [c.slug]: { usd: String(c.price?.usd ?? data.defaultPrice.usd), inr: String(c.price?.inr ?? data.defaultPrice.inr) } })} className={btn}>Set price</button>
                                {c.price && <button onClick={async () => { if (await ask({ title: `Make "${c.title}" free?`, body: 'Anyone who signs in will get the whole course.', yes: 'Make free' })) savePrice(c.slug, { free: true }) }} disabled={busy === c.slug} className={btn}>Make free</button>}
                                {c.custom && <button onClick={() => savePrice(c.slug, { reset: true })} disabled={busy === c.slug} className="text-xs text-gray-500 hover:text-gray-800 px-1">Back to standard</button>}
                              </div>
                            )}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
              <p className="text-xs text-gray-500 mt-3">Buyers in India are charged the rupee price so UPI and net banking work. Everyone else is charged the dollar price by card. Only managers can change prices and offers.</p>
            </>
          )}
        </>
      )}
    </AdminPage>
  )
}
