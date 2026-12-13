'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import * as XLSX from 'xlsx'
import { Download, RefreshCw } from 'lucide-react'
import { AdminPage, EmptyState, Loading, Notice, Segmented, Tile, btn, card, field } from '@/components/admin/ui'
import { DateRangeFilter, daysAgoYMD, todayYMD, type DateRange } from '@/components/crm/shared'
import { STATUS_LABEL, TYPE_LABEL, applyFilters, summarise, type Account, type PostRow, type RowStatus } from '@/lib/autopilot/analysis'
import type { PostStats, Reach } from '@/lib/autopilot/reach'
import { money } from '@/lib/money'

// Autopilot analysis (owner, 13 December 2026: "can we have a dashbaord view for analysis with simple charts in admin
// panel? with filters"). The figures come from /api/admin/autopilot/analysis; charts follow docs/DESIGN.md, section 9
// ("A page of figures"): one job and one axis for each chart, the checked blues, the same numbers in the table.

const SERIES = '#2a78d6'
const POSTED = '#1c5cab', PLANNED = '#5996e0', NOT_POSTED = '#a8b0be'
const AHEAD_DAYS = 14
const num = (n: number) => n.toLocaleString('en-IN')
const nice = (ymd: string) => new Date(`${ymd}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })
const aheadYMD = () => new Date(Date.now() + AHEAD_DAYS * 86_400_000).toISOString().slice(0, 10)
const label = (t: string) => TYPE_LABEL[t] || t
/** A cell an spreadsheet must not read as a formula. */
const cell = (v: string) => (/^[=+\-@\t\r]/.test(v) ? `'${v}` : v)

interface SaleCourse { key: string; kind: string; title: string; enrolments: number; payments: number; usd: number; inr: number; coupons: number }
interface Sales { totals: { payments: number; usd: number; inr: number; enrolments: number; learnersJoined: number }; daily: { day: string; enrolments: number; usd: number; inr: number }[]; courses: SaleCourse[] }
interface Data {
  from: string; to: string; today: string; rows: PostRow[]; notMeasured: string[]; commentsRead: { profile: string | null; page: string | null }
  reach: Reach | null; history: Record<string, { pageFollowers?: number; udemyStudents?: number }>; sales: Sales | null; salesProblem: string | null
}
type Source = 'all' | 'linkedin' | 'website' | 'udemy'
const UNAVAILABLE = 'unavailable'
/** A sum of figures that may be missing: null when none of them could be read. */
const total = (xs: (number | null | undefined)[]) => (xs.some(x => typeof x === 'number') ? xs.reduce<number>((n, x) => n + (x || 0), 0) : null)
const shown = (n: number | null) => (n === null ? <span className="text-base font-medium text-gray-500">{UNAVAILABLE}</span> : num(n))
const mondayYMD = (ymd: string) => { const d = new Date(`${ymd}T12:00:00Z`); d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7)); return d.toISOString().slice(0, 10) }
const KIND_LABEL: Record<string, string> = { studio: 'Learning Studio', short: 'Short course', claude: 'Claude course' }

/** One series in columns over time (followers by day, enrolments by week). Point at a column, or tab to it, to read it. */
function Columns({ title, note, points, unit, empty, wide }: { title: string; note?: string; points: { key: string; label: string; n: number }[]; unit: string; empty: string; wide?: boolean }) {
  const [at, setAt] = useState<number | null>(null)
  const lo = Math.min(...points.map(p => p.n)), hi = Math.max(1, ...points.map(p => p.n))
  // Followers change slowly: the axis starts a little under the smallest figure, said on the axis, so a change shows.
  const base = unit === 'followers' && points.length > 1 && lo > 20 ? Math.floor(lo * 0.9) : 0
  const n = points.length
  return (
    <figure className={`${card} p-4 min-w-0 ${wide ? 'lg:col-span-2' : ''}`}>
      <figcaption className="flex items-baseline justify-between gap-3"><span className="text-[13px] font-semibold text-gray-900">{title}</span>{note && <span className="text-xs text-gray-500">{note}</span>}</figcaption>
      {!n ? <p className="mt-3 text-xs text-gray-500">{empty}</p> : (
        <div className="mt-3 grid grid-cols-[auto_1fr] gap-x-2">
          <div className="flex h-[120px] flex-col justify-between text-right text-[10.5px] leading-none tabular-nums text-gray-500" aria-hidden="true"><span>{num(hi)}</span><span>{num(base)}</span></div>
          <div className="relative h-[120px]" onMouseLeave={() => setAt(null)}>
            <div className="absolute inset-x-0 top-0 border-t border-gray-100" /><div className="absolute inset-x-0 bottom-0 border-t border-gray-300" />
            <div className="absolute inset-0 flex items-end gap-[2px]">
              {points.map((p, i) => (
                <button key={p.key} type="button" onMouseEnter={() => setAt(i)} onFocus={() => setAt(i)} onBlur={() => setAt(null)} aria-label={`${p.label}: ${num(p.n)} ${unit}`}
                  className="group relative flex h-full min-w-0 flex-1 cursor-default flex-col items-center justify-end focus:outline-none">
                  <span className="block w-full max-w-[24px] rounded-t-[4px] group-focus-visible:outline group-focus-visible:outline-2 group-focus-visible:outline-offset-1 group-focus-visible:outline-gray-900" style={{ height: `${Math.max(p.n > base ? 2 : 0, ((p.n - base) / Math.max(1, hi - base)) * 100)}%`, background: SERIES, opacity: at === null || at === i ? 1 : 0.55 }} />
                  {at === i && <span className={`pointer-events-none absolute bottom-[calc(100%-36px)] z-10 whitespace-nowrap rounded-md bg-gray-900 px-2 py-1 text-[11px] leading-snug text-white shadow ${i < n / 3 ? 'left-0' : i >= (2 * n) / 3 ? 'right-0' : 'left-1/2 -translate-x-1/2'}`}><b className="font-semibold">{p.label}</b> · {num(p.n)} {unit}</span>}
                </button>
              ))}
            </div>
          </div>
          <div />
          <div className="mt-1.5 flex justify-between text-[10.5px] text-gray-500" aria-hidden="true"><span>{points[0].label}</span>{n > 1 && <span>{points[n - 1].label}</span>}</div>
        </div>
      )}
    </figure>
  )
}

function Bars({ title, note, rows, empty }: { title: string; note?: string; rows: { name: string; n: number }[]; empty: string }) {
  const most = Math.max(1, ...rows.map(r => r.n))
  return (
    <figure className={`${card} p-4 min-w-0`}>
      <figcaption className="flex items-baseline justify-between gap-3"><span className="text-[13px] font-semibold text-gray-900">{title}</span>{note && <span className="text-xs text-gray-500">{note}</span>}</figcaption>
      {!rows.length ? <p className="mt-3 text-xs text-gray-500">{empty}</p> : (
        <ul className="mt-3 space-y-2">
          {rows.map(r => (
            <li key={r.name} tabIndex={0} aria-label={`${r.name}: ${num(r.n)}`} className="rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500">
              <div className="flex justify-between gap-2 text-xs text-gray-700"><span className="truncate">{r.name}</span><span className="tabular-nums text-gray-900 font-medium">{num(r.n)}</span></div>
              <div className="mt-1 h-2.5 rounded-full bg-gray-100"><div className="h-2.5 rounded-full" style={{ width: `${Math.max(2, (r.n / most) * 100)}%`, background: SERIES }} /></div>
            </li>
          ))}
        </ul>
      )}
    </figure>
  )
}

/** Posts per week, as columns of posted, planned and not posted. Point at a column, or tab to it, to read it. */
function Weeks({ weeks }: { weeks: { week: string; posted: number; planned: number; notPosted: number }[] }) {
  const [at, setAt] = useState<number | null>(null)
  const top = Math.max(1, ...weeks.map(w => w.posted + w.planned + w.notPosted))
  const n = weeks.length
  const parts = [['posted', POSTED], ['planned', PLANNED], ['not posted', NOT_POSTED]] as const
  return (
    <figure className={`${card} p-4 min-w-0 lg:col-span-2`}>
      <figcaption className="flex flex-wrap items-baseline justify-between gap-3">
        <span className="text-[13px] font-semibold text-gray-900">Posts per week</span>
        <span className="flex flex-wrap gap-3 text-xs text-gray-600">{parts.map(([name, c]) => <span key={name} className="inline-flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-sm" style={{ background: c }} />{name}</span>)}</span>
      </figcaption>
      <div className="mt-3 grid grid-cols-[auto_1fr] gap-x-2">
        <div className="flex h-[140px] flex-col justify-between text-right text-[10.5px] leading-none tabular-nums text-gray-500" aria-hidden="true"><span>{top}</span><span>{Math.round(top / 2)}</span><span>0</span></div>
        <div className="relative h-[140px]" onMouseLeave={() => setAt(null)}>
          <div className="absolute inset-x-0 top-0 border-t border-gray-100" /><div className="absolute inset-x-0 top-1/2 border-t border-gray-100" /><div className="absolute inset-x-0 bottom-0 border-t border-gray-300" />
          <div className="absolute inset-0 flex items-end gap-[2px]">
            {weeks.map((w, i) => {
              const total = w.posted + w.planned + w.notPosted
              return (
                <button key={w.week} type="button" onMouseEnter={() => setAt(i)} onFocus={() => setAt(i)} onBlur={() => setAt(null)}
                  aria-label={`Week of ${nice(w.week)}: ${w.posted} posted, ${w.planned} planned, ${w.notPosted} not posted`}
                  className="group relative flex h-full min-w-0 flex-1 cursor-default flex-col items-center justify-end focus:outline-none">
                  <span className="flex w-full max-w-[24px] flex-col-reverse overflow-hidden rounded-t-[4px] group-focus-visible:outline group-focus-visible:outline-2 group-focus-visible:outline-offset-1 group-focus-visible:outline-gray-900" style={{ height: `${(total / top) * 100}%` }}>
                    {total > 0 && [w.posted, w.planned, w.notPosted].map((v, k) => v > 0 && <span key={k} style={{ height: `${(v / total) * 100}%`, background: parts[k][1], opacity: at === null || at === i ? 1 : 0.55 }} className="block w-full border-t border-white/60 first:border-t-0" />)}
                  </span>
                  {at === i && (
                    <span className={`pointer-events-none absolute bottom-[calc(100%-40px)] z-10 whitespace-nowrap rounded-md bg-gray-900 px-2 py-1 text-left text-[11px] leading-snug text-white shadow ${i < n / 3 ? 'left-0' : i >= (2 * n) / 3 ? 'right-0' : 'left-1/2 -translate-x-1/2'}`}>
                      <b className="font-semibold">Week of {nice(w.week)}</b>
                      <span className="block">{w.posted} posted · {w.planned} planned · {w.notPosted} not posted</span>
                    </span>
                  )}
                </button>
              )
            })}
          </div>
        </div>
        <div />
        <div className="mt-1.5 flex justify-between text-[10.5px] text-gray-500" aria-hidden="true">
          <span>{weeks[0] && nice(weeks[0].week)}</span>{n > 2 && <span>{nice(weeks[Math.floor(n / 2)].week)}</span>}{n > 1 && <span>{nice(weeks[n - 1].week)}</span>}
        </div>
      </div>
    </figure>
  )
}

export default function AutopilotAnalysisPage() {
  const [range, setRange] = useState<DateRange>({ days: 56, from: '', to: '' })
  const [data, setData] = useState<Data | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [account, setAccount] = useState<Account | 'all'>('all')
  const [postType, setPostType] = useState('all')
  const [status, setStatus] = useState<RowStatus | 'all'>('all')
  const [page, setPage] = useState(0)
  const [source, setSource] = useState<Source>('all')
  const [course, setCourse] = useState('all')

  // A ready-made period runs from that many days back to two weeks ahead, so the planned posts show too.
  const from = range.days > 0 ? daysAgoYMD(range.days) : range.from || daysAgoYMD(56)
  const to = range.days > 0 ? aheadYMD() : range.to || todayYMD()
  const load = async (fresh = false) => {
    setLoading(true); setError('')
    const r = await fetch(`/api/admin/autopilot/analysis?${new URLSearchParams({ from, to, ...(fresh ? { fresh: '1' } : {}) })}`).catch(() => null)
    const j = r ? await r.json().catch(() => ({})) : {}
    setLoading(false)
    if (!r || !r.ok) { setError(j.error || 'Could not read the figures.'); return }
    setData(j); setPage(0)
  }
  useEffect(() => { load() }, [from, to]) // eslint-disable-line react-hooks/exhaustive-deps

  // A course chosen narrows the posts to those about it, the website's sales to it, and Udemy to it.
  const about = (title: string) => course === 'all' || title.toLowerCase().includes(course.toLowerCase()) || course.toLowerCase().includes(title.toLowerCase())
  const rows = useMemo(() => (data ? applyFilters(data.rows, { from: data.from, to: data.to, account, postType, status }).filter(r => about(r.title)) : []), [data, account, postType, status, course]) // eslint-disable-line react-hooks/exhaustive-deps
  const stat = (r: PostRow): PostStats | null => (r.urn && data?.reach?.posts[r.urn]) || null
  const courses = useMemo(() => [...new Set([...(data?.sales?.courses || []).map(c => c.title), ...(data?.reach?.udemy || []).map(c => c.title)])].sort(), [data])
  const saleRows = (data?.sales?.courses || []).filter(c => about(c.title)).sort((a, b) => b.payments - a.payments || b.enrolments - a.enrolments)
  const udemyRows = (data?.reach?.udemy || []).filter(c => about(c.title)).sort((a, b) => (b.students || 0) - (a.students || 0))
  const posted = rows.filter(r => r.status === 'posted')
  const head = {
    impressions: total(posted.map(r => stat(r)?.impressions)),
    engagement: total(posted.flatMap(r => { const x = stat(r); return x ? [x.reactions, x.comments, x.reposts] : [] })),
    followers: data?.reach?.pageFollowers ?? null,
    payments: course === 'all' ? data?.sales?.totals.payments ?? null : data?.sales ? saleRows.reduce((n, c) => n + c.payments, 0) : null,
    inr: course === 'all' ? data?.sales?.totals.inr ?? 0 : saleRows.reduce((n, c) => n + c.inr, 0),
    usd: course === 'all' ? data?.sales?.totals.usd ?? 0 : saleRows.reduce((n, c) => n + c.usd, 0),
    enrolments: course === 'all' ? data?.sales?.totals.enrolments ?? null : data?.sales ? saleRows.reduce((n, c) => n + c.enrolments, 0) : null,
    students: data?.reach?.udemy ? total(udemyRows.map(c => c.students)) : null,
  }
  const followerLine = Object.entries(data?.history || {}).filter(([d, v]) => typeof v.pageFollowers === 'number' && (!data || (d >= data.from && d <= data.to))).map(([d, v]) => ({ key: d, label: nice(d), n: v.pageFollowers! }))
  const enrolWeeks = useMemo(() => {
    const m = new Map<string, number>()
    for (const d of data?.sales?.daily || []) m.set(mondayYMD(d.day), (m.get(mondayYMD(d.day)) || 0) + d.enrolments)
    return [...m.entries()].sort().map(([w, n]) => ({ key: w, label: `Week of ${nice(w)}`, n }))
  }, [data])
  const topReach = posted.filter(r => typeof stat(r)?.impressions === 'number').sort((a, b) => stat(b)!.impressions! - stat(a)!.impressions!).slice(0, 8)
  const show = (x: Source) => source === 'all' || source === x
  const sum = useMemo(() => summarise(rows, data?.from || from, data?.to || to), [rows, data, from, to])
  const types = useMemo(() => [...new Set((data?.rows || []).map(r => r.postType))], [data])
  const filtered = account !== 'all' || postType !== 'all' || status !== 'all' || course !== 'all'
  const PER = 25, pages = Math.max(1, Math.ceil(rows.length / PER)), pg = Math.min(page, pages - 1)

  function excel() {
    if (!data) return
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows.map(r => ({ Day: r.date, Account: r.account === 'profile' ? 'Profile' : 'Page', Repost: r.repost ? 'yes' : 'no', 'Post type': cell(label(r.postType)), Post: cell(r.title), Status: STATUS_LABEL[r.status], Impressions: stat(r)?.impressions ?? '', Reactions: stat(r)?.reactions ?? '', 'Comments (LinkedIn)': stat(r)?.comments ?? '', Reposts: stat(r)?.reposts ?? '', Clicks: stat(r)?.clicks ?? '', 'Comments read': r.comments ?? '', Note: cell(r.reason || '') }))), 'Posts')
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(sum.perWeek.map(w => ({ 'Week of': w.week, Posted: w.posted, Planned: w.planned, 'Not posted': w.notPosted }))), 'By week')
    if (data.sales) XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(saleRows.map(c => ({ Course: cell(c.title), Kind: KIND_LABEL[c.kind] || c.kind, Enrolments: c.enrolments, Payments: c.payments, Rupees: Math.round(c.inr), Dollars: Math.round(c.usd * 100) / 100, Coupons: c.coupons }))), 'Website sales')
    if (data.reach?.udemy) XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(udemyRows.map(c => ({ Course: cell(c.title), Students: c.students ?? UNAVAILABLE, Reviews: c.reviews ?? UNAVAILABLE, Rating: c.rating ?? UNAVAILABLE, Published: c.published ? 'yes' : 'no' }))), 'Udemy')
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(Object.entries(data.history).map(([d, v]) => ({ Day: d, 'Page followers': v.pageFollowers ?? '', 'Udemy students': v.udemyStudents ?? '' }))), 'Over time')
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet([...(data.reach?.unavailable || []).map(u => ({ Note: `Unavailable: ${u.what}. ${u.why} What would unlock it: ${u.unlock}` })), { Note: `Period ${data.from} to ${data.to}. Filters: account ${account}, type ${postType}, status ${status}, course ${course}.` }, ...data.notMeasured.map(n => ({ Note: n }))]), 'How it is counted')
    XLSX.writeFile(wb, `gennoor-autopilot-${data.from}-to-${data.to}.xlsx`)
  }

  return (
    <AdminPage title="Autopilot analysis" description="What the autopilot posted and what came of it: LinkedIn's figures, followers, website sales and Udemy students."
      info="A figure that cannot be read says unavailable, and the end of the page says why and what would make it readable. Nothing here is estimated."
      actions={<><button type="button" onClick={() => load(true)} disabled={loading} className={btn}><RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />Refresh</button><button type="button" onClick={excel} disabled={!data} className={btn}><Download className="h-3.5 w-3.5" />Download Excel</button></>}>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <DateRangeFilter value={range} onChange={setRange} presets={[{ days: 28, label: '4 weeks' }, { days: 56, label: '8 weeks' }, { days: 91, label: '3 months' }, { days: 182, label: '6 months' }]} />
        <span className="text-xs text-gray-500">{data ? `${nice(data.from)} to ${nice(data.to)}${range.days > 0 ? ', with the next two weeks' : ''}` : ''}</span>
      </div>
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <Segmented ariaLabel="Source" value={source} onChange={setSource} options={[{ key: 'all' as const, label: 'Everything' }, { key: 'linkedin' as const, label: 'LinkedIn' }, { key: 'website' as const, label: 'Website sales' }, { key: 'udemy' as const, label: 'Udemy' }]} />
      </div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Segmented ariaLabel="Account" value={account} onChange={setAccount} options={[{ key: 'all' as const, label: 'Both accounts' }, { key: 'profile' as const, label: 'My profile' }, { key: 'page' as const, label: 'Company page' }]} />
        <select aria-label="Kind of post" value={postType} onChange={e => setPostType(e.target.value)} className={`${field} !w-auto pr-9`}><option value="all">Every kind of post</option>{types.map(t => <option key={t} value={t}>{label(t)}</option>)}</select>
        <select aria-label="Status" value={status} onChange={e => setStatus(e.target.value as RowStatus | 'all')} className={`${field} !w-auto pr-9`}><option value="all">Every status</option>{(Object.keys(STATUS_LABEL) as RowStatus[]).map(s => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}</select>
        <select aria-label="Course" value={course} onChange={e => setCourse(e.target.value)} className={`${field} !w-auto max-w-[16rem] pr-9`}><option value="all">Every course</option>{courses.map(c => <option key={c} value={c}>{c}</option>)}</select>
        {filtered && <button type="button" onClick={() => { setAccount('all'); setPostType('all'); setStatus('all'); setCourse('all') }} className={btn}>Clear filters</button>}
      </div>
      {error && <Notice tone="error" className="mb-3">{error}</Notice>}
      {!data ? <Loading tiles={5} rows={4} label="Reading the figures" /> : (
        <div className={loading ? 'opacity-60 transition-opacity' : ''}>
          <h2 className="!text-sm !mb-2 font-semibold text-gray-900">At a glance</h2>
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3 mb-4">
            <Tile label="LinkedIn impressions" value={shown(head.impressions)} note="on the posts shown" info="Times the posts were shown on LinkedIn, as LinkedIn counts them. Unavailable where LinkedIn does not give them to the site: see the end of the page." />
            <Tile label="Reactions, comments, reposts" value={shown(head.engagement)} note="LinkedIn's own count" />
            <Tile label="Page followers" value={shown(head.followers)} note="company page, now" />
            <Tile label="Website sales" value={shown(head.payments)} note={data.sales ? `${money(head.inr, 'INR')} · ${money(head.usd, 'USD')}` : 'payments in the period'} info="Payments for Learning Studio courses in the period, from the site's own records. Rupees and dollars are kept apart." />
            <Tile label="Website enrolments" value={shown(head.enrolments)} note="paid, coupon or open" />
            <Tile label="Udemy students" value={shown(head.students)} note="all time, from Udemy" />
          </div>

          {show('linkedin') && (
            <div className="grid lg:grid-cols-2 gap-3 mb-4">
              <Bars title="Most seen posts" note="LinkedIn impressions" rows={topReach.map(r => ({ name: `${nice(r.date)} · ${r.account === 'page' ? 'Page' : 'Profile'} · ${r.title}`, n: stat(r)!.impressions! }))} empty="No impressions could be read for these posts: see the end of the page." />
              <Columns title="Company page followers" note="once a day" unit="followers" points={followerLine} empty="Not read yet: the site reads them once a day from now on." />
            </div>
          )}
          {show('website') && (
            <div className="grid lg:grid-cols-2 gap-3 mb-4">
              <Columns title="Website enrolments per week" note={course === 'all' ? 'every course' : 'all courses; by course in the table'} unit="enrolments" points={enrolWeeks} empty={data.salesProblem || 'No enrolments in this period.'} />
              <section className={`${card} overflow-hidden min-w-0`}>
                <div className="px-4 py-2.5 border-b border-gray-100 flex items-center justify-between gap-2"><h2 className="!text-sm !mb-0 font-semibold">Website sales by course</h2><Link href="/admin/learner-analytics" className="text-xs text-primary-700 underline">Learners</Link></div>
                {data.salesProblem ? <p className="px-4 py-3 text-xs text-amber-800">{data.salesProblem}</p> : !saleRows.length ? <p className="px-4 py-3 text-xs text-gray-500">No sales or enrolments in this period.</p> : (
                  <div className="overflow-x-auto"><table className="w-full text-[13px]">
                    <thead className="text-xs text-gray-500 text-left"><tr className="border-b border-gray-100"><th className="px-4 py-2 font-medium">Course</th><th className="px-2 py-2 font-medium text-right">Enrolled</th><th className="px-2 py-2 font-medium text-right">Paid</th><th className="px-4 py-2 font-medium text-right">Revenue</th></tr></thead>
                    <tbody>{saleRows.slice(0, 12).map(c => (
                      <tr key={c.key} className="border-b border-gray-100 last:border-0 align-top">
                        <td className="px-4 py-2 text-gray-900 min-w-[11rem]">{c.title}<span className="block text-xs text-gray-500">{KIND_LABEL[c.kind] || c.kind}{c.coupons ? ` · ${c.coupons} by coupon` : ''}</span></td>
                        <td className="px-2 py-2 text-right tabular-nums text-gray-700">{num(c.enrolments)}</td>
                        <td className="px-2 py-2 text-right tabular-nums text-gray-700">{num(c.payments)}</td>
                        <td className="px-4 py-2 text-right tabular-nums text-gray-700 whitespace-nowrap">{c.inr || c.usd ? [c.inr ? money(c.inr, 'INR') : '', c.usd ? money(c.usd, 'USD') : ''].filter(Boolean).join(' · ') : '–'}</td>
                      </tr>))}</tbody>
                  </table></div>
                )}
              </section>
            </div>
          )}
          {show('udemy') && (
            <section className={`${card} mb-4 overflow-hidden`}>
              <div className="px-4 py-2.5 border-b border-gray-100 flex items-center justify-between gap-2"><h2 className="!text-sm !mb-0 font-semibold">Udemy courses</h2><span className="text-xs text-gray-500">students all time; revenue is not given by Udemy</span></div>
              {!data.reach?.udemy ? <p className="px-4 py-3 text-xs text-gray-500">Udemy could not be read: see the end of the page.</p> : !udemyRows.length ? <p className="px-4 py-3 text-xs text-gray-500">No Udemy course matches.</p> : (
                <div className="overflow-x-auto"><table className="w-full text-[13px]">
                  <thead className="text-xs text-gray-500 text-left"><tr className="border-b border-gray-100"><th className="px-4 py-2 font-medium">Course</th><th className="px-2 py-2 font-medium text-right">Students</th><th className="px-2 py-2 font-medium text-right">Reviews</th><th className="px-4 py-2 font-medium text-right">Rating</th></tr></thead>
                  <tbody>{udemyRows.map(c => (
                    <tr key={c.id} className="border-b border-gray-100 last:border-0">
                      <td className="px-4 py-2 text-gray-900 min-w-[11rem]">{c.url ? <a href={c.url} target="_blank" rel="noopener noreferrer" className="hover:underline">{c.title}</a> : c.title}{!c.published && <span className="text-xs text-gray-500"> · not published</span>}</td>
                      <td className="px-2 py-2 text-right tabular-nums text-gray-700">{c.students === null ? <span className="text-gray-500">{UNAVAILABLE}</span> : num(c.students)}</td>
                      <td className="px-2 py-2 text-right tabular-nums text-gray-700">{c.reviews === null ? <span className="text-gray-500">{UNAVAILABLE}</span> : num(c.reviews)}</td>
                      <td className="px-4 py-2 text-right tabular-nums text-gray-700">{c.rating === null ? <span className="text-gray-500">{UNAVAILABLE}</span> : c.rating.toFixed(1)}</td>
                    </tr>))}</tbody>
                </table></div>
              )}
            </section>
          )}

          {show('linkedin') && <>
          <h2 className="!text-sm !mb-2 font-semibold text-gray-900">The autopilot's posts</h2>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-4">
            <Tile label="Posted" value={num(sum.posted)} note="on the accounts chosen" />
            <Tile label="Planned" value={num(sum.planned)} note="not out yet" />
            <Tile label="Held or failed" value={num(sum.held)} note="waiting for you" info="Held: a rule check or the last look stopped it. Failed: LinkedIn refused it. Both are on the Autopilot page." />
            <Tile label="Skipped" value={num(sum.skipped)} note="by you or too late" />
            <Tile label="Comments read" value={num(sum.comments)} note="on the posts posted" info="Comments the site has read: from LinkedIn's emails for your profile, and from the page while its permission works." />
          </div>
          {!rows.length ? <EmptyState title={filtered ? 'Nothing matches these filters' : 'No posts planned in this period'} hint={filtered ? 'Clear the filters or choose a longer period.' : 'The autopilot plans a week ahead once it is on.'} /> : (
            <>
              <div className="grid lg:grid-cols-2 gap-3 mb-4">
                <Weeks weeks={sum.perWeek} />
                <Bars title="By kind of post" note="all statuses" rows={sum.byType.map(t => ({ name: label(t.key), n: t.n }))} empty="Nothing in this period." />
                <Bars title="By account" note="all statuses" rows={sum.byAccount.map(t => ({ name: t.key, n: t.n }))} empty="Nothing in this period." />
                <Bars title="Most comments" note="posted, comments read" rows={sum.topComments.map(r => ({ name: `${nice(r.date)} · ${r.title}`, n: r.comments || 0 }))} empty="No comments read on these posts yet." />
                <figure className={`${card} p-4 min-w-0`}>
                  <figcaption className="text-[13px] font-semibold text-gray-900">How it ended</figcaption>
                  <ul className="mt-3 space-y-1.5 text-xs text-gray-700">{(Object.keys(STATUS_LABEL) as RowStatus[]).map(s => { const n = rows.filter(r => r.status === s).length; return <li key={s} className="flex justify-between"><button type="button" onClick={() => setStatus(status === s ? 'all' : s)} className="text-left text-primary-700 hover:underline">{STATUS_LABEL[s]}</button><span className="tabular-nums font-medium text-gray-900">{num(n)} <span className="text-gray-500 font-normal">({Math.round((n / rows.length) * 100)}%)</span></span></li> })}</ul>
                  <p className="mt-3 text-xs text-gray-500">Press a status to see only those posts.</p>
                </figure>
              </div>

              <section className={`${card} mb-4 overflow-hidden`}>
                <div className="px-4 py-2.5 border-b border-gray-100 flex items-center justify-between gap-2"><h2 className="!text-sm !mb-0 font-semibold">Posts</h2><span className="text-xs text-gray-500">{num(rows.length)} in all</span></div>
                <div className="overflow-x-auto">
                  <table className="w-full text-[13px]">
                    <thead className="text-xs text-gray-500 text-left"><tr className="border-b border-gray-100"><th className="px-4 py-2 font-medium">Day</th><th className="px-2 py-2 font-medium">Account</th><th className="px-2 py-2 font-medium">Kind</th><th className="px-2 py-2 font-medium">Post</th><th className="px-2 py-2 font-medium">Status</th><th className="px-2 py-2 font-medium text-right">Impressions</th><th className="px-2 py-2 font-medium text-right">Reactions</th><th className="px-2 py-2 font-medium text-right">Reposts</th><th className="px-4 py-2 font-medium text-right">Comments</th></tr></thead>
                    <tbody>
                      {rows.slice(pg * PER, pg * PER + PER).map(r => (
                        <tr key={r.id} className="border-b border-gray-100 last:border-0 hover:bg-gray-50 align-top">
                          <td className="px-4 py-2 whitespace-nowrap text-gray-700">{nice(r.date)}</td>
                          <td className="px-2 py-2 whitespace-nowrap text-gray-700">{r.account === 'profile' ? 'Profile' : 'Page'}{r.repost ? <span className="text-gray-500"> · {r.account === 'page' ? 'repost' : 'reshare'}</span> : ''}</td>
                          <td className="px-2 py-2 text-gray-700">{label(r.postType)}</td>
                          <td className="px-2 py-2 text-gray-900 min-w-[14rem]">{r.title}{r.reason && <span className="block text-xs text-amber-800">{r.reason}</span>}</td>
                          <td className="px-2 py-2 whitespace-nowrap text-gray-700">{STATUS_LABEL[r.status]}</td>
                          {(['impressions', 'reactions', 'reposts'] as const).map(k => <td key={k} className="px-2 py-2 text-right tabular-nums text-gray-700">{stat(r)?.[k] ?? <span className="text-gray-500">–</span>}</td>)}
                          <td className="px-4 py-2 text-right tabular-nums text-gray-700">{stat(r)?.comments ?? r.comments ?? <span className="text-gray-500">–</span>}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {pages > 1 && <div className="px-4 py-2 flex items-center justify-between text-xs text-gray-500 border-t border-gray-100"><span>{pg * PER + 1}–{Math.min(rows.length, pg * PER + PER)} of {rows.length}</span><span className="flex gap-1"><button type="button" disabled={pg === 0} onClick={() => setPage(pg - 1)} className={btn}>Newer</button><button type="button" disabled={pg >= pages - 1} onClick={() => setPage(pg + 1)} className={btn}>Older</button></span></div>}
              </section>
            </>
          )}
          </>}
          <section className={`${card} p-4`}>
            <h2 className="!text-sm !mb-1 font-semibold">Unavailable, and what would unlock it</h2>
            <ul className="list-disc pl-5 space-y-1 text-xs text-gray-600">
              {(data.reach?.unavailable || []).map(u => <li key={u.what}><b className="font-medium text-gray-900">{u.what}:</b> {u.why} <span className="text-gray-500">Unlock: {u.unlock}</span></li>)}
              {!data.reach && <li>LinkedIn and Udemy could not be read just now. Press Refresh to try again.</li>}
              {data.salesProblem && <li>{data.salesProblem}</li>}
            </ul>
            <h2 className="!text-sm !mt-3 !mb-1 font-semibold">How it is counted</h2>
            <ul className="list-disc pl-5 space-y-1 text-xs text-gray-600">{data.notMeasured.map(n => <li key={n}>{n}</li>)}</ul>
            {data.reach && <p className="mt-2 text-xs text-gray-600">LinkedIn and Udemy last read {new Date(data.reach.readAt).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}.</p>}
            <p className="mt-2 text-xs text-gray-600">Comments last read: profile {data.commentsRead.profile ? new Date(data.commentsRead.profile).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : 'not yet'}, page {data.commentsRead.page ? new Date(data.commentsRead.page).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : 'not yet'} (<Link href="/admin/linkedin-comments" className="text-primary-700 underline">LinkedIn comments</Link>). The plan itself is on the <Link href="/admin/autopilot" className="text-primary-700 underline">Autopilot</Link> page.</p>
          </section>
        </div>
      )}
    </AdminPage>
  )
}
